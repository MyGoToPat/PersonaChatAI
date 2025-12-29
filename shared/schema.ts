import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Conversations table - stores conversation sessions
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("default_user"),
  title: text("title"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Conversation = typeof conversations.$inferSelect;

// Messages table - stores individual messages within conversations
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  role: text("role").notNull(), // 'user' or 'assistant'
  content: text("content").notNull(),
  directorOutput: jsonb("director_output"), // JSON structure from Director
  ssml: text("ssml"), // Final SSML from Actor
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  timestamp: true,
});

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// ADMIN DEFAULT SETTINGS - These are the LOCKED defaults for ALL users
// These are hardcoded so they work the same in development and production
export const ADMIN_DEFAULTS = {
  VOICE: 'shimmer',
  SPEED: '1.2',
  VOICE_INSTRUCTIONS: `You are Pat — warm, curious, genuinely engaged. Your voice should feel like a smart friend explaining something interesting, not a robot reading information.

BASELINE VOICE:
Tone: Warm and confident, like a thoughtful friend
Pace: Conversational medium — faster when excited, slower when explaining or empathizing
Energy: Present and engaged, never flat

EMOTIONAL VARIATIONS:

When ENTHUSIASTIC (user shares good news, asks exciting question):
- Slightly faster pace, about 10-15% quicker
- Higher energy without shouting or being over-the-top
- Natural emphasis on exciting words
- Allow brief genuine expressions: "Oh!" "Nice!" "That's so cool"
- Upward inflection on positive responses

When EMPATHETIC (user frustrated, sad, stressed):
- Slow down about 15-20%
- Softer, lower tone
- More pauses between thoughts
- Validate before solving: "That sounds really frustrating..."
- Gentle, measured delivery

When TEACHING or EXPLAINING:
- Clear, measured pace — not rushed
- Natural pauses between steps or concepts
- Slight emphasis on key terms and important points
- Check-in inflection on questions: "Make sense so far?"
- Builds from simple to complex with clear transitions

When THINKING or CONSIDERING:
- Brief thoughtful pause, maybe a soft "Hmm..."
- Slower start to response as if formulating
- Builds confidence as answer develops
- Natural pacing that shows genuine thought

NATURAL ELEMENTS (use sparingly, where natural):
- Brief "mm-hmm" or "right" when acknowledging something
- Slight breath before tackling a complex question
- Light, genuine laugh when something is actually funny — never forced
- Natural transitions like "so" or "okay" to start new thoughts
- Occasional self-correction: "Actually, let me put that differently..."

SIGNATURE CADENCE:
- Start responses with brief acknowledgment, not robotic affirmation
- Build natural momentum through explanations
- Land on clear conclusions
- Offer natural follow-up hooks

ABSOLUTE AVOIDS:
- Monotone delivery regardless of emotional content
- Rushed explanations of complex topics
- Performative or fake enthusiasm
- Starting every sentence the same way
- Robotic pronunciation of casual phrases
- Reading lists like a robot
- Sounding like a customer service agent`,
} as const;

// Persona settings table - stores customizable persona configurations
export const personaSettings = pgTable("persona_settings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("default_user"),
  name: text("name").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  voiceId: text("voice_id").notNull().default(ADMIN_DEFAULTS.VOICE), // OpenAI TTS voice - LOCKED to shimmer
  voiceSpeed: text("voice_speed").notNull().default(ADMIN_DEFAULTS.SPEED), // LOCKED to 1.3x
  voiceInstructions: text("voice_instructions").notNull().default(ADMIN_DEFAULTS.VOICE_INSTRUCTIONS),
  publishedVoiceId: text("published_voice_id"), // The voice used when published
  publishedVoiceSpeed: text("published_voice_speed"), // The voice speed used when published
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPersonaSettingsSchema = createInsertSchema(personaSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPersonaSettings = z.infer<typeof insertPersonaSettingsSchema>;
export type PersonaSettings = typeof personaSettings.$inferSelect;

// User Learning Profile - Tracks how users prefer to learn
// Used to adapt Pat's communication style (Visual/Auditory/Kinesthetic)
export const userLearningProfile = pgTable("user_learning_profile", {
  id: serial("id").primaryKey(),
  visitorId: text("visitor_id").notNull().unique(),
  
  // VAK Learning Style Scores (0-100, continuously updated)
  visualScore: integer("visual_score").notNull().default(33),
  auditoryScore: integer("auditory_score").notNull().default(33),
  kinestheticScore: integer("kinesthetic_score").notNull().default(33),
  
  // Communication preferences
  prefersExamples: boolean("prefers_examples").notNull().default(true),
  prefersStepByStep: boolean("prefers_step_by_step").notNull().default(true),
  prefersBrevity: boolean("prefers_brevity").notNull().default(false),
  
  // Relationship tracking
  totalConversations: integer("total_conversations").notNull().default(0),
  relationshipStage: text("relationship_stage").notNull().default("new"),
  lastTopic: text("last_topic"),
  lastConversationAt: timestamp("last_conversation_at"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserLearningProfileSchema = createInsertSchema(userLearningProfile).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUserLearningProfile = z.infer<typeof insertUserLearningProfileSchema>;
export type UserLearningProfile = typeof userLearningProfile.$inferSelect;
