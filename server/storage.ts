import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
import {
  users,
  moodEntries,
  dailyMetrics,
  aiNudges,
  chatMessages,
  journalEntries,
  watchers,
  type User,
  type InsertUser,
  type MoodEntry,
  type InsertMoodEntry,
  type DailyMetrics,
  type InsertDailyMetrics,
  type AiNudge,
  type InsertAiNudge,
  type ChatMessage,
  type InsertChatMessage,
  type JournalEntry,
  type InsertJournalEntry,
  type Watcher,
  type InsertWatcher,
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getMoodEntries(): Promise<MoodEntry[]>;
  getMoodEntryByDate(date: string): Promise<MoodEntry | null>;
  createMoodEntry(entry: InsertMoodEntry): Promise<MoodEntry>;
  upsertMoodEntry(entry: InsertMoodEntry): Promise<MoodEntry>;

  getDailyMetrics(): Promise<DailyMetrics[]>;
  getDailyMetricsByDate(date: string): Promise<DailyMetrics | null>;
  createDailyMetrics(metrics: InsertDailyMetrics): Promise<DailyMetrics>;
  upsertDailyMetrics(metrics: InsertDailyMetrics): Promise<DailyMetrics>;

  getNudges(): Promise<AiNudge[]>;
  createNudge(nudge: InsertAiNudge): Promise<AiNudge>;
  dismissNudge(id: number): Promise<void>;

  getChatMessages(): Promise<ChatMessage[]>;
  createChatMessage(msg: InsertChatMessage): Promise<ChatMessage>;
  clearChatMessages(): Promise<void>;

  getJournalEntries(): Promise<JournalEntry[]>;
  createJournalEntry(entry: InsertJournalEntry & { sentiment?: string | null }): Promise<JournalEntry>;

  getWatchers(): Promise<Watcher[]>;
  createWatcher(watcher: InsertWatcher): Promise<Watcher>;
  deleteWatcher(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getMoodEntries(): Promise<MoodEntry[]> {
    return db.select().from(moodEntries).orderBy(desc(moodEntries.date));
  }

  async getMoodEntryByDate(date: string): Promise<MoodEntry | null> {
    const [entry] = await db.select().from(moodEntries).where(eq(moodEntries.date, date));
    return entry || null;
  }

  async createMoodEntry(entry: InsertMoodEntry): Promise<MoodEntry> {
    const [result] = await db.insert(moodEntries).values(entry).returning();
    return result;
  }

  async upsertMoodEntry(entry: InsertMoodEntry): Promise<MoodEntry> {
    const existing = await this.getMoodEntryByDate(entry.date);
    if (existing) {
      const [result] = await db
        .update(moodEntries)
        .set({ mood: entry.mood, energy: entry.energy, note: entry.note })
        .where(eq(moodEntries.id, existing.id))
        .returning();
      return result;
    }
    return this.createMoodEntry(entry);
  }

  async getDailyMetrics(): Promise<DailyMetrics[]> {
    return db.select().from(dailyMetrics).orderBy(desc(dailyMetrics.date));
  }

  async getDailyMetricsByDate(date: string): Promise<DailyMetrics | null> {
    const [metric] = await db.select().from(dailyMetrics).where(eq(dailyMetrics.date, date));
    return metric || null;
  }

  async createDailyMetrics(metrics: InsertDailyMetrics): Promise<DailyMetrics> {
    const [result] = await db.insert(dailyMetrics).values(metrics).returning();
    return result;
  }

  async upsertDailyMetrics(metrics: InsertDailyMetrics): Promise<DailyMetrics> {
    const existing = await this.getDailyMetricsByDate(metrics.date);
    if (existing) {
      const [result] = await db
        .update(dailyMetrics)
        .set({
          screenTimeMinutes: metrics.screenTimeMinutes,
          steps: metrics.steps,
          workoutMinutes: metrics.workoutMinutes,
          sleepHours: metrics.sleepHours,
        })
        .where(eq(dailyMetrics.id, existing.id))
        .returning();
      return result;
    }
    return this.createDailyMetrics(metrics);
  }

  async getNudges(): Promise<AiNudge[]> {
    return db.select().from(aiNudges).orderBy(desc(aiNudges.createdAt));
  }

  async createNudge(nudge: InsertAiNudge): Promise<AiNudge> {
    const [result] = await db.insert(aiNudges).values(nudge).returning();
    return result;
  }

  async dismissNudge(id: number): Promise<void> {
    await db.update(aiNudges).set({ dismissed: 1 }).where(eq(aiNudges.id, id));
  }

  async getChatMessages(): Promise<ChatMessage[]> {
    return db.select().from(chatMessages).orderBy(chatMessages.createdAt);
  }

  async createChatMessage(msg: InsertChatMessage): Promise<ChatMessage> {
    const [result] = await db.insert(chatMessages).values(msg).returning();
    return result;
  }

  async clearChatMessages(): Promise<void> {
    await db.delete(chatMessages);
  }

  async getJournalEntries(): Promise<JournalEntry[]> {
    return db.select().from(journalEntries).orderBy(desc(journalEntries.createdAt));
  }

  async createJournalEntry(entry: InsertJournalEntry & { sentiment?: string | null }): Promise<JournalEntry> {
    const [result] = await db.insert(journalEntries).values({
      content: entry.content,
      sentiment: entry.sentiment || null,
    }).returning();
    return result;
  }
  async getWatchers(): Promise<Watcher[]> {
    return db.select().from(watchers).orderBy(desc(watchers.createdAt));
  }

  async createWatcher(watcher: InsertWatcher): Promise<Watcher> {
    const [result] = await db.insert(watchers).values(watcher).returning();
    return result;
  }

  async deleteWatcher(id: number): Promise<void> {
    await db.delete(watchers).where(eq(watchers.id, id));
  }
}

export const storage = new DatabaseStorage();
