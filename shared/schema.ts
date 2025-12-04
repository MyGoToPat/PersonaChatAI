import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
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
  SPEED: '1.3',
  VOICE_INSTRUCTIONS: 'Speak in a calm, warm, educated tone. Sound like a thoughtful conversational partner who genuinely cares. Use natural pacing with appropriate pauses.',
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
