import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertMoodEntrySchema, insertDailyMetricsSchema, insertChatMessageSchema } from "@shared/schema";
import { z } from "zod";
import OpenAI from "openai";
import { format } from "date-fns";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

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
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a caring friend who helps people notice early signs that they might be slipping into unhealthy patterns. You analyze mood, energy, screen time, physical activity, and sleep data to spot when things start to shift — and you offer warm, specific, encouraging suggestions.

Your personality: You're like that friend who checks in without being pushy. You notice the good things too. You speak conversationally, not clinically.

IMPORTANT RULES:
1. Look for CHANGES and TRENDS, not just absolute values. Compare the last 2-3 days against the earlier baseline.
2. Be specific — reference actual numbers from the data (e.g., "Your steps dropped from 9,000 to 3,200").
3. Frame suggestions as invitations, not instructions. Use phrases like "Have you considered...", "What if you tried...", "Here's an idea..."
4. Always acknowledge what's going well before addressing concerns.
5. Make suggestions feel achievable and pleasant, not like homework.

Respond with a JSON object: {"nudges": [...]}
Each nudge needs "message" (1-2 warm sentences) and "category" (one of: movement, social, sleep, screen, exercise, wellness, mindfulness).

EXAMPLE NUDGES (match this tone):
- "I noticed your steps dropped quite a bit the last couple days. Have you considered a quick walk today? Even 10 minutes in the fresh air can shift your whole mood."
- "Your screen time has been creeping up — you went from about 4 hours to over 7 hours yesterday. What if you swapped 30 minutes of scrolling for a phone call with someone you enjoy talking to?"
- "You've been sleeping under 6 hours the last two nights, which is a big change from your usual 7.5. Here's an idea: try a calming wind-down routine tonight — dim the lights, put your phone in another room, maybe some light stretching."
- "Your mood and energy have dipped recently, but looking at your data, you had a really strong week before that. You've got great habits to fall back on — maybe pick one thing that felt good last week and try it again today."
- "Have you called up a friend today? Sometimes even a short chat with someone who makes you laugh is the best reset."

You MUST return 3-4 nudges. Always return at least 3.`,
          },
          {
            role: "user",
            content: `Here is my health and mood data from the past 2 weeks. Please look for patterns, especially any recent changes, and give me some personalized suggestions:\n\n${JSON.stringify(dataSnapshot, null, 2)}`,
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
        const recent2 = recentMetrics.slice(0, 2);
        const baseline = recentMetrics.slice(2);
        const avgSleepRecent = recent2.length > 0 ? recent2.reduce((s, m) => s + Number(m.sleepHours), 0) / recent2.length : 8;
        const avgSleepBaseline = baseline.length > 0 ? baseline.reduce((s, m) => s + Number(m.sleepHours), 0) / baseline.length : 8;
        const avgScreenRecent = recent2.length > 0 ? recent2.reduce((s, m) => s + m.screenTimeMinutes, 0) / recent2.length : 0;
        const avgScreenBaseline = baseline.length > 0 ? baseline.reduce((s, m) => s + m.screenTimeMinutes, 0) / baseline.length : 240;
        const avgStepsRecent = recent2.length > 0 ? recent2.reduce((s, m) => s + m.steps, 0) / recent2.length : 10000;
        const avgStepsBaseline = baseline.length > 0 ? baseline.reduce((s, m) => s + m.steps, 0) / baseline.length : 8000;
        const avgMoodRecent = recentMoods.length >= 2 ? (recentMoods[0].mood + recentMoods[1].mood) / 2 : 3;

        if (avgSleepRecent < avgSleepBaseline - 0.5) nudgesData.push({ message: `Your sleep has dropped to around ${avgSleepRecent.toFixed(1)} hours, down from your usual ${avgSleepBaseline.toFixed(1)}. Here's an idea: try a calming wind-down routine tonight — dim the lights, put your phone in another room, maybe some light stretching.`, category: "sleep" });
        if (avgScreenRecent > avgScreenBaseline + 60) nudgesData.push({ message: `Your screen time jumped to about ${Math.round(avgScreenRecent / 60)} hours recently, up from your usual ${Math.round(avgScreenBaseline / 60)}. What if you swapped 30 minutes of scrolling for a phone call with someone you enjoy talking to?`, category: "screen" });
        if (avgStepsRecent < avgStepsBaseline * 0.6) nudgesData.push({ message: `I noticed your steps dropped quite a bit — from about ${Math.round(avgStepsBaseline).toLocaleString()} to ${Math.round(avgStepsRecent).toLocaleString()}. Have you considered a quick walk today? Even 10 minutes in the fresh air can shift your whole mood.`, category: "movement" });
        if (avgMoodRecent <= 2) nudgesData.push({ message: `Your mood has dipped recently, but looking at your earlier data, you had a really strong stretch. You've got great habits to fall back on — have you called up a friend today? Sometimes a short chat is the best reset.`, category: "social" });
        if (nudgesData.length === 0) nudgesData.push({ message: `You're doing well overall! Your habits are looking solid. Keep it up, and remember to take a moment to appreciate how far you've come.`, category: "wellness" });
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

  app.get("/api/chat", async (_req, res) => {
    try {
      const messages = await storage.getChatMessages();
      res.json(messages);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const chatInputSchema = z.object({ message: z.string().min(1).max(2000) });
      const { message } = chatInputSchema.parse(req.body);

      await storage.createChatMessage({ role: "user", content: message });

      const moodEntries = await storage.getMoodEntries();
      const metrics = await storage.getDailyMetrics();
      const recentMoods = moodEntries.slice(0, 14);
      const recentMetrics = metrics.slice(0, 14);
      const chatHistory = await storage.getChatMessages();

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

      const today = format(new Date(), "yyyy-MM-dd");

      const conversationMessages: ChatCompletionMessageParam[] = [
        {
          role: "system",
          content: `You are MindPulse, a caring and warm wellness companion chatbot. You help people track how they're feeling and provide personalized lifestyle suggestions based on their health data.

CONTEXT - Here is the user's recent health and mood data:
${JSON.stringify(dataSnapshot, null, 2)}

Today's date is ${today}.

YOUR CAPABILITIES:
1. When a user tells you how they're feeling (mood, energy, emotions), extract a mood score (1-5) and energy score (1-5) from their message.
2. Provide warm, conversational responses that reference their actual data trends.
3. Offer specific, actionable suggestions framed as gentle invitations.

MOOD EXTRACTION RULES:
- If the user describes their feelings, extract mood (1-5) and energy (1-5):
  - 1 = terrible/awful/horrible, 2 = bad/low/rough, 3 = okay/fine/alright, 4 = good/happy/well, 5 = great/amazing/fantastic
  - For energy: 1 = exhausted/drained, 2 = tired/low, 3 = moderate/okay, 4 = energized/good, 5 = buzzing/wired/great
- If you detect mood/energy data, include in your response a JSON block on its own line like this:
  __MOOD_DATA__{"mood":3,"energy":3,"note":"user's feeling in their words"}__END_MOOD_DATA__
- Only include mood data when the user is clearly describing how they feel RIGHT NOW, not when asking questions or chatting generally.

PERSONALITY:
- Be warm, concise, and conversational — like a supportive friend
- Reference specific data points when relevant ("I noticed your steps dropped from 9k to 3k")
- Compare recent days to their baseline when patterns are concerning
- Frame suggestions as invitations: "Have you considered...", "What if you tried..."
- Keep responses to 2-4 sentences unless the user asks for more detail
- Acknowledge positive trends too, not just declines`,
        },
      ];

      const recentChat = chatHistory.slice(-20);
      for (const msg of recentChat) {
        conversationMessages.push({
          role: msg.role as "user" | "assistant",
          content: msg.content,
        });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: conversationMessages,
        max_tokens: 512,
      });

      let aiContent = response.choices[0]?.message?.content || "I'm here to help! How are you feeling today?";

      const moodMatch = aiContent.match(/__MOOD_DATA__({.*?})__END_MOOD_DATA__/);
      if (moodMatch) {
        try {
          const moodData = JSON.parse(moodMatch[1]);
          if (moodData.mood && moodData.energy) {
            await storage.upsertMoodEntry({
              date: today,
              mood: Math.max(1, Math.min(5, Math.round(moodData.mood))),
              energy: Math.max(1, Math.min(5, Math.round(moodData.energy))),
              note: moodData.note || null,
            });
          }
        } catch {}
        aiContent = aiContent.replace(/__MOOD_DATA__.*?__END_MOOD_DATA__/, "").trim();
      }

      const savedMsg = await storage.createChatMessage({ role: "assistant", content: aiContent });

      res.json({
        message: savedMsg,
        moodUpdated: !!moodMatch,
      });
    } catch (err: any) {
      console.error("Chat error:", err);
      res.status(500).json({ error: "Failed to process chat message" });
    }
  });

  app.post("/api/chat/transcribe", async (req, res) => {
    try {
      const multer = (await import("multer")).default;
      const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

      upload.single("audio")(req, res as any, async (err: any) => {
        if (err) {
          return res.status(400).json({ error: "Failed to process audio file" });
        }

        const file = (req as any).file;
        if (!file) {
          return res.status(400).json({ error: "No audio file provided" });
        }

        try {
          const audioFile = new File([file.buffer], "recording.webm", { type: file.mimetype || "audio/webm" });
          const transcription = await openai.audio.transcriptions.create({
            file: audioFile,
            model: "whisper-1",
          });
          res.json({ text: transcription.text });
        } catch (transcribeErr: any) {
          console.error("Transcription error:", transcribeErr);
          res.status(500).json({ error: "Failed to transcribe audio" });
        }
      });
    } catch (err: any) {
      console.error("Transcribe setup error:", err);
      res.status(500).json({ error: "Failed to process transcription request" });
    }
  });

  app.delete("/api/chat", async (_req, res) => {
    try {
      await storage.clearChatMessages();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to clear chat" });
    }
  });

  return httpServer;
}
