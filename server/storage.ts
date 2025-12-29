import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq, desc, and } from "drizzle-orm";
import { 
  type User, 
  type InsertUser,
  type Conversation,
  type InsertConversation,
  type Message,
  type InsertMessage,
  type PersonaSettings,
  type InsertPersonaSettings,
  type UserLearningProfile,
  type InsertUserLearningProfile,
  users,
  conversations,
  messages,
  personaSettings,
  userLearningProfile
} from "@shared/schema";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Conversation methods
  getConversation(id: number): Promise<Conversation | undefined>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  getConversationsByUser(userId: string): Promise<Conversation[]>;

  // Message methods
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByConversation(conversationId: number): Promise<Message[]>;

  // Persona methods
  getPersonaByUser(userId: string): Promise<PersonaSettings | undefined>;
  createPersona(persona: InsertPersonaSettings): Promise<PersonaSettings>;
  updatePersona(id: number, persona: Partial<InsertPersonaSettings>): Promise<PersonaSettings | undefined>;

  // Learning Profile methods
  getUserLearningProfile(visitorId: string): Promise<UserLearningProfile | undefined>;
  createUserLearningProfile(profile: InsertUserLearningProfile): Promise<UserLearningProfile>;
  updateUserLearningScores(visitorId: string, scores: { visual: number; auditory: number; kinesthetic: number }): Promise<void>;
  updateUserRelationship(visitorId: string, topic?: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  // Conversation methods
  async getConversation(id: number): Promise<Conversation | undefined> {
    const result = await db.select().from(conversations).where(eq(conversations.id, id));
    return result[0];
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const result = await db.insert(conversations).values(conversation).returning();
    // Neon HTTP driver may not return results, so fetch if needed
    if (!result || result.length === 0) {
      const userId = conversation.userId || "default_user";
      const fetched = await db.select().from(conversations).where(eq(conversations.userId, userId)).limit(1);
      if (fetched && fetched.length > 0) {
        return fetched[0];
      }
      throw new Error("Failed to create conversation");
    }
    return result[0];
  }

  async getConversationsByUser(userId: string): Promise<Conversation[]> {
    const result = await db.select().from(conversations).where(eq(conversations.userId, userId));
    return result || [];
  }

  // Message methods
  async createMessage(message: InsertMessage): Promise<Message> {
    const result = await db.insert(messages).values(message).returning();
    // Neon HTTP driver may not return results, so fetch if needed
    if (!result || result.length === 0) {
      // Get the latest message with matching role and content (order by id desc to get most recent)
      const fetched = await db.select().from(messages)
        .where(and(
          eq(messages.conversationId, message.conversationId),
          eq(messages.role, message.role)
        ))
        .orderBy(desc(messages.id))
        .limit(1);
      if (fetched && fetched.length > 0) {
        return fetched[0];
      }
      throw new Error("Failed to create message");
    }
    return result[0];
  }

  async getMessagesByConversation(conversationId: number): Promise<Message[]> {
    try {
      const result = await db.select().from(messages).where(eq(messages.conversationId, conversationId));
      return result || [];
    } catch (error) {
      console.error("Error in getMessagesByConversation:", error);
      return [];
    }
  }

  // Persona methods
  async getPersonaByUser(userId: string): Promise<PersonaSettings | undefined> {
    try {
      const result = await db.select().from(personaSettings).where(eq(personaSettings.userId, userId));
      return (result && result.length > 0) ? result[0] : undefined;
    } catch (error) {
      console.error("Error in getPersonaByUser:", error);
      return undefined;
    }
  }

  async createPersona(persona: InsertPersonaSettings): Promise<PersonaSettings> {
    const result = await db.insert(personaSettings).values(persona).returning();
    // Neon HTTP driver may not return results, so fetch if needed
    if (!result || result.length === 0) {
      const userId = persona.userId || "default_user";
      const fetched = await db.select().from(personaSettings).where(eq(personaSettings.userId, userId));
      if (fetched && fetched.length > 0) {
        return fetched[0];
      }
      throw new Error("Failed to create persona");
    }
    return result[0];
  }

  async updatePersona(id: number, persona: Partial<InsertPersonaSettings>): Promise<PersonaSettings | undefined> {
    try {
      // Perform the update
      await db.update(personaSettings)
        .set({ ...persona, updatedAt: new Date() })
        .where(eq(personaSettings.id, id));
      
      // Fetch the updated persona (more reliable than .returning() with Neon)
      const result = await db.select().from(personaSettings).where(eq(personaSettings.id, id));
      return (result && result.length > 0) ? result[0] : undefined;
    } catch (error) {
      console.error("Error in updatePersona:", error);
      return undefined;
    }
  }

  // Learning Profile methods
  async getUserLearningProfile(visitorId: string): Promise<UserLearningProfile | undefined> {
    try {
      const result = await db.select().from(userLearningProfile).where(eq(userLearningProfile.visitorId, visitorId));
      return (result && result.length > 0) ? result[0] : undefined;
    } catch (error) {
      console.error("Error in getUserLearningProfile:", error);
      return undefined;
    }
  }

  async createUserLearningProfile(profile: InsertUserLearningProfile): Promise<UserLearningProfile> {
    const result = await db.insert(userLearningProfile).values(profile).returning();
    if (!result || result.length === 0) {
      const fetched = await db.select().from(userLearningProfile).where(eq(userLearningProfile.visitorId, profile.visitorId));
      if (fetched && fetched.length > 0) return fetched[0];
      throw new Error("Failed to create learning profile");
    }
    return result[0];
  }

  async updateUserLearningScores(visitorId: string, scores: { visual: number; auditory: number; kinesthetic: number }): Promise<void> {
    await db.update(userLearningProfile)
      .set({
        visualScore: Math.round(scores.visual),
        auditoryScore: Math.round(scores.auditory),
        kinestheticScore: Math.round(scores.kinesthetic),
        updatedAt: new Date(),
      })
      .where(eq(userLearningProfile.visitorId, visitorId));
  }

  async updateUserRelationship(visitorId: string, topic?: string): Promise<void> {
    const profile = await this.getUserLearningProfile(visitorId);
    const newCount = (profile?.totalConversations || 0) + 1;
    const stage = newCount < 3 ? 'new' : newCount < 10 ? 'familiar' : 'regular';
    
    await db.update(userLearningProfile)
      .set({
        totalConversations: newCount,
        relationshipStage: stage,
        lastTopic: topic || profile?.lastTopic,
        lastConversationAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userLearningProfile.visitorId, visitorId));
  }
}

export const storage = new DatabaseStorage();
