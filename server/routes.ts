import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertMoodEntrySchema, insertDailyMetricsSchema } from "@shared/schema";
import OpenAI from "openai";
import { format } from "date-fns";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/mood-entries", async (_req, res) => {
    try {
      const entries = await storage.getMoodEntries();
      res.json(entries);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch mood entries" });
    }
  });

  app.get("/api/mood-entries/:date", async (req, res) => {
    try {
      const entry = await storage.getMoodEntryByDate(req.params.date);
      res.json(entry);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch mood entry" });
    }
  });

  app.post("/api/mood-entries", async (req, res) => {
    try {
      const parsed = insertMoodEntrySchema.parse(req.body);
      const entry = await storage.upsertMoodEntry(parsed);
      res.json(entry);
    } catch (err: any) {
      res.status(400).json({ error: err.message || "Invalid mood entry" });
    }
  });

  app.get("/api/metrics", async (_req, res) => {
    try {
      const metrics = await storage.getDailyMetrics();
      res.json(metrics);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  app.get("/api/metrics/:date", async (req, res) => {
    try {
      const metric = await storage.getDailyMetricsByDate(req.params.date);
      res.json(metric);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  app.post("/api/metrics", async (req, res) => {
    try {
      const parsed = insertDailyMetricsSchema.parse(req.body);
      const metric = await storage.upsertDailyMetrics(parsed);
      res.json(metric);
    } catch (err: any) {
      res.status(400).json({ error: err.message || "Invalid metrics" });
    }
  });

  app.get("/api/nudges", async (_req, res) => {
    try {
      const nudges = await storage.getNudges();
      res.json(nudges);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch nudges" });
    }
  });

  app.patch("/api/nudges/:id/dismiss", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.dismissNudge(id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to dismiss nudge" });
    }
  });

  app.post("/api/nudges/generate", async (_req, res) => {
    try {
      const moodEntries = await storage.getMoodEntries();
      const metrics = await storage.getDailyMetrics();

      const recentMoods = moodEntries.slice(0, 14);
      const recentMetrics = metrics.slice(0, 14);

      if (recentMoods.length === 0 && recentMetrics.length === 0) {
        const today = format(new Date(), "yyyy-MM-dd");
        const defaultNudge = await storage.createNudge({
          date: today,
          message: "Start tracking your mood and habits to get personalized insights! Log your first mood check-in to begin.",
          category: "wellness",
          dismissed: 0,
        });
        return res.json([defaultNudge]);
      }

      const dataSnapshot = {
        moods: recentMoods.map((m) => ({
          date: m.date,
          mood: m.mood,
          energy: m.energy,
          note: m.note,
        })),
        metrics: recentMetrics.map((m) => ({
          date: m.date,
          screenTimeMinutes: m.screenTimeMinutes,
          steps: m.steps,
          workoutMinutes: m.workoutMinutes,
          sleepHours: m.sleepHours,
        })),
      };

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: `You are a compassionate wellness assistant that analyzes mood and habit patterns to provide gentle, actionable suggestions. You look at trends in screen time, physical activity, sleep, and self-reported mood/energy levels to identify concerning patterns.

Your tone should be warm, supportive, and non-judgmental. Never be preachy or condescending. Focus on small, achievable actions.

Respond with a JSON object containing a "nudges" array of 2-4 nudges. Each nudge should have:
- "message": A brief, friendly suggestion (1-2 sentences max)
- "category": One of "movement", "social", "sleep", "screen", "exercise", "wellness", "mindfulness"

Example response format:
{"nudges": [{"message": "Your screen time...", "category": "screen"}]}

Examples of good nudges:
- "Your screen time has been climbing over the past few days. How about taking a 15-minute walk before your next screen session?"
- "You've been sleeping under 7 hours for 3 nights in a row. Try setting a wind-down alarm 30 minutes before your target bedtime."
- "Your step count has been lower than usual. Maybe call a friend and catch up while taking a walk?"
- "Your mood has dipped this week. A short workout or stretching session might help lift your spirits."

Only suggest things that are clearly supported by the data. Don't make assumptions beyond what the data shows.`,
          },
          {
            role: "user",
            content: `Here is my health data from the past 2 weeks. Please analyze it and give me some gentle nudges based on any patterns you notice:\n\n${JSON.stringify(dataSnapshot, null, 2)}`,
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1024,
      });

      const content = response.choices[0]?.message?.content || "{}";
      console.log("AI nudge response:", content);
      let nudgesData: { message: string; category: string }[] = [];

      try {
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          nudgesData = parsed;
        } else if (parsed.nudges && Array.isArray(parsed.nudges)) {
          nudgesData = parsed.nudges;
        } else if (parsed.suggestions && Array.isArray(parsed.suggestions)) {
          nudgesData = parsed.suggestions;
        } else if (parsed.message && parsed.category) {
          nudgesData = [parsed];
        }
      } catch {
        nudgesData = [{ message: content, category: "general" }];
      }

      if (nudgesData.length === 0) {
        const avgSleep = recentMetrics.length > 0 ? recentMetrics.reduce((s, m) => s + Number(m.sleepHours), 0) / recentMetrics.length : 8;
        const avgScreen = recentMetrics.length > 0 ? recentMetrics.reduce((s, m) => s + m.screenTimeMinutes, 0) / recentMetrics.length : 0;
        const avgSteps = recentMetrics.length > 0 ? recentMetrics.reduce((s, m) => s + m.steps, 0) / recentMetrics.length : 10000;
        const avgMood = recentMoods.length > 0 ? recentMoods.reduce((s, m) => s + m.mood, 0) / recentMoods.length : 3;

        if (avgSleep < 7) nudgesData.push({ message: `Your average sleep has been ${avgSleep.toFixed(1)} hours. Try setting a wind-down alarm 30 minutes before your target bedtime tonight.`, category: "sleep" });
        if (avgScreen > 300) nudgesData.push({ message: `You've been averaging ${Math.round(avgScreen / 60)} hours of screen time. Consider taking a 15-minute break every couple of hours.`, category: "screen" });
        if (avgSteps < 6000) nudgesData.push({ message: `Your step count has been on the lower side. A short 10-minute walk could help boost your energy.`, category: "movement" });
        if (avgMood < 3) nudgesData.push({ message: `Your mood has been a bit low lately. Reaching out to a friend or trying a quick workout might help lift your spirits.`, category: "wellness" });
        if (nudgesData.length === 0) nudgesData.push({ message: `You're doing well overall! Keep up the good habits and remember to stay hydrated.`, category: "wellness" });
      }

      const today = format(new Date(), "yyyy-MM-dd");
      const savedNudges = [];

      for (const nudge of nudgesData.slice(0, 4)) {
        if (nudge.message && nudge.category) {
          const saved = await storage.createNudge({
            date: today,
            message: nudge.message,
            category: nudge.category,
            dismissed: 0,
          });
          savedNudges.push(saved);
        }
      }

      res.json(savedNudges);
    } catch (err: any) {
      console.error("Error generating nudges:", err);
      res.status(500).json({ error: "Failed to generate AI insights" });
    }
  });

  return httpServer;
}
