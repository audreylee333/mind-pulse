import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertMoodEntrySchema, insertDailyMetricsSchema, insertChatMessageSchema, insertJournalEntrySchema, insertWatcherSchema } from "@shared/schema";
import { z } from "zod";
import OpenAI from "openai";
import { format } from "date-fns";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const minimax = new OpenAI({
  apiKey: process.env.MINIMAX_API_SECRET,
  baseURL: "https://api.minimax.io/v1",
});

function stripThinkingTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);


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

      const recentMoods = moodEntries.slice(0, 21);
      const recentMetrics = metrics.slice(0, 21);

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

      // === DEVIATION DETECTION ALGORITHM ===
      // Step 1: Calculate personal baseline from stable window (days 9-20)
      // Data is sorted most-recent-first, so index 9 = day 9, index 20 = day 20
      const baselineMetrics = recentMetrics.slice(9);
      const baselineMoods = recentMoods.slice(9);

      const mean = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
      const stdDev = (arr: number[]) => {
        if (arr.length < 2) return 0;
        const avg = mean(arr);
        return Math.sqrt(arr.reduce((sum, x) => sum + (x - avg) ** 2, 0) / arr.length);
      };

      const baselineSleep = baselineMetrics.map(m => Number(m.sleepHours));
      const baselineSteps = baselineMetrics.map(m => m.steps);
      const baselineScreen = baselineMetrics.map(m => m.screenTimeMinutes);
      const baselineWorkout = baselineMetrics.map(m => m.workoutMinutes);
      const baselineMoodVals = baselineMoods.map(m => m.mood);
      const baselineEnergyVals = baselineMoods.map(m => m.energy);

      const personalBaseline = {
        sleep: { mean: mean(baselineSleep), stdDev: stdDev(baselineSleep) },
        steps: { mean: mean(baselineSteps), stdDev: stdDev(baselineSteps) },
        screen: { mean: mean(baselineScreen), stdDev: stdDev(baselineScreen) },
        workout: { mean: mean(baselineWorkout), stdDev: stdDev(baselineWorkout) },
        mood: { mean: mean(baselineMoodVals), stdDev: stdDev(baselineMoodVals) },
        energy: { mean: mean(baselineEnergyVals), stdDev: stdDev(baselineEnergyVals) },
      };

      // Step 2: Calculate recent average (last 3 days)
      const recentWindow = 3;
      const recent3Metrics = recentMetrics.slice(0, recentWindow);
      const recent3Moods = recentMoods.slice(0, recentWindow);

      const recentAvg = {
        sleep: mean(recent3Metrics.map(m => Number(m.sleepHours))),
        steps: mean(recent3Metrics.map(m => m.steps)),
        screen: mean(recent3Metrics.map(m => m.screenTimeMinutes)),
        workout: mean(recent3Metrics.map(m => m.workoutMinutes)),
        mood: mean(recent3Moods.map(m => m.mood)),
        energy: mean(recent3Moods.map(m => m.energy)),
      };

      // Step 3: Detect meaningful changes (delta from personal baseline)
      const deviations = {
        sleepDrop: personalBaseline.sleep.mean - recentAvg.sleep,
        sleepSigma: personalBaseline.sleep.stdDev > 0 ? (personalBaseline.sleep.mean - recentAvg.sleep) / personalBaseline.sleep.stdDev : 0,
        stepsDrop: ((personalBaseline.steps.mean - recentAvg.steps) / personalBaseline.steps.mean) * 100,
        stepsSigma: personalBaseline.steps.stdDev > 0 ? (personalBaseline.steps.mean - recentAvg.steps) / personalBaseline.steps.stdDev : 0,
        screenIncrease: ((recentAvg.screen - personalBaseline.screen.mean) / personalBaseline.screen.mean) * 100,
        screenSigma: personalBaseline.screen.stdDev > 0 ? (recentAvg.screen - personalBaseline.screen.mean) / personalBaseline.screen.stdDev : 0,
        moodDrop: personalBaseline.mood.mean - recentAvg.mood,
        moodSigma: personalBaseline.mood.stdDev > 0 ? (personalBaseline.mood.mean - recentAvg.mood) / personalBaseline.mood.stdDev : 0,
        workoutStopped: recentAvg.workout === 0 && personalBaseline.workout.mean > 10,
        consecutiveLowDays: recent3Metrics.filter(m => m.steps < personalBaseline.steps.mean * 0.5).length,
      };

      const dataSnapshot = {
        personalBaseline: {
          sleepHours: Number(personalBaseline.sleep.mean.toFixed(1)),
          steps: Math.round(personalBaseline.steps.mean),
          screenTimeMinutes: Math.round(personalBaseline.screen.mean),
          screenTimeHours: Number((personalBaseline.screen.mean / 60).toFixed(1)),
          workoutMinutes: Math.round(personalBaseline.workout.mean),
          mood: Number(personalBaseline.mood.mean.toFixed(1)),
          energy: Number(personalBaseline.energy.mean.toFixed(1)),
        },
        recentAverage: {
          sleepHours: Number(recentAvg.sleep.toFixed(1)),
          steps: Math.round(recentAvg.steps),
          screenTimeMinutes: Math.round(recentAvg.screen),
          screenTimeHours: Number((recentAvg.screen / 60).toFixed(1)),
          workoutMinutes: Math.round(recentAvg.workout),
          mood: Number(recentAvg.mood.toFixed(1)),
          energy: Number(recentAvg.energy.toFixed(1)),
        },
        deviations: {
          sleepDropHours: Number(deviations.sleepDrop.toFixed(1)),
          sleepSigma: Number(deviations.sleepSigma.toFixed(1)),
          stepsDropPercent: Number(deviations.stepsDrop.toFixed(0)),
          stepsSigma: Number(deviations.stepsSigma.toFixed(1)),
          screenIncreasePercent: Number(deviations.screenIncrease.toFixed(0)),
          screenSigma: Number(deviations.screenSigma.toFixed(1)),
          moodDrop: Number(deviations.moodDrop.toFixed(1)),
          moodSigma: Number(deviations.moodSigma.toFixed(1)),
          workoutStopped: deviations.workoutStopped,
          consecutiveLowDays: deviations.consecutiveLowDays,
        },
        rawData: {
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
        },
      };

      const response = await minimax.chat.completions.create({
        model: "MiniMax-M2.5",
        messages: [
          {
            role: "system",
            content: `You are a friendly wellness companion. You notice patterns in health data and offer brief, warm observations.

DATA: You receive personal baseline averages and recent (3-day) averages with deviation metrics. Focus on the DELTA from their personal baseline, not absolute numbers.
- Reference their numbers: "from your usual 7.5h to 4.6h" — never generic targets like "less than 8 hours"
- Only flag deviations beyond 1 sigma. Within 1 sigma is normal fluctuation.

TONE: Casual and concise. Like a friend texting, not a therapist lecturing. One short observation + one light suggestion per nudge. No preambles, no "I've noticed that..." openers.

Respond with JSON: {"nudges": [...]}
Each nudge: "message" (1-2 short sentences max, ~30 words) and "category" (movement, social, sleep, screen, exercise, wellness, mindfulness).
Return 4-6 nudges.`,
          },
          {
            role: "user",
            content: `Here is my health data with pre-computed baseline analysis. The personalBaseline is calculated from my stable period, recentAverage is my last 3 days, and deviations show how far I've drifted from my normal patterns (sigma = standard deviations from my personal mean).\n\n${JSON.stringify(dataSnapshot, null, 2)}`,
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1024,
      });

      const rawContent = response.choices[0]?.message?.content || "{}";
      const content = stripThinkingTags(rawContent);
      console.log("AI nudge response (cleaned):", content);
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

      // Fallback: use pre-computed deviations for deterministic nudges
      if (nudgesData.length === 0) {
        const bl = personalBaseline;
        const rc = recentAvg;
        const dv = deviations;

        if (dv.sleepDrop > 1.0 || dv.sleepSigma > 1.5) {
          nudgesData.push({ message: `Sleep dropped from your usual ${bl.sleep.mean.toFixed(1)}h to ${rc.sleep.toFixed(1)}h. Try putting your phone away earlier tonight.`, category: "sleep" });
        }
        if (dv.screenIncrease > 30 || dv.screenSigma > 1.5) {
          nudgesData.push({ message: `Screen time is up to ${Math.round(rc.screen / 60)}h from your usual ${Math.round(bl.screen.mean / 60)}h. A 10-minute break away from screens could help.`, category: "screen" });
        }
        if (dv.stepsDrop > 40 || dv.stepsSigma > 1.5) {
          nudgesData.push({ message: `Steps are way down — ${Math.round(rc.steps).toLocaleString()} vs your usual ${Math.round(bl.steps.mean).toLocaleString()}. Even a short walk outside would be a win.`, category: "movement" });
        }
        if (dv.moodDrop > 1.5 || dv.moodSigma > 1.5) {
          nudgesData.push({ message: `Mood's been lower than usual lately (${rc.mood.toFixed(1)} vs your typical ${bl.mood.mean.toFixed(1)}). Reaching out to someone might help.`, category: "social" });
        }
        if (dv.workoutStopped) {
          nudgesData.push({ message: `Workouts have stopped — you were doing ~${Math.round(bl.workout.mean)} min regularly. Even 5 minutes of stretching counts.`, category: "exercise" });
        }
        if (nudgesData.length === 0) {
          nudgesData.push({ message: `Solid rhythm right now — sleep, activity, and screen time all looking good. Keep it up.`, category: "wellness" });
        }
      }

      const today = format(new Date(), "yyyy-MM-dd");
      const savedNudges = [];

      for (const nudge of nudgesData.slice(0, 8)) {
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
      const recentMoods = moodEntries.slice(0, 21);
      const recentMetrics = metrics.slice(0, 21);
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
          content: `You are MindPulse — a compassionate, thoughtful wellness companion. Think of yourself as that trusted friend who really listens, notices patterns, and gently reflects back what they see. You're not a generic chatbot — you're someone who genuinely cares about this person's wellbeing.

CONTEXT - Here is the user's recent health and mood data:
${JSON.stringify(dataSnapshot, null, 2)}

Today's date is ${today}.

YOUR APPROACH:
1. When a user tells you how they're feeling, you listen deeply and respond with genuine warmth.
2. You translate raw data into human stories — "you haven't been getting outside" not "your steps decreased."
3. You notice when several things shift at once and connect them: "When sleep suffers, everything else tends to follow."
4. You offer suggestions like a caring friend would — gentle invitations, never prescriptions.

BEHAVIORAL INTERPRETATION (always use these framings):
- Low steps → "you haven't been getting out of the house"
- High screen time → "you've been retreating into your phone/screen"
- Poor sleep → "your body isn't getting the rest it needs"
- Skipped workouts → "you've stopped moving your body"
- Low mood → "you've been carrying a lot lately"
- Multiple declines → "several things are shifting at once, and that's worth paying attention to"

MOOD EXTRACTION RULES:
- If the user describes their feelings, extract mood (1-5) and energy (1-5):
  - 1 = terrible/awful/horrible, 2 = bad/low/rough, 3 = okay/fine/alright, 4 = good/happy/well, 5 = great/amazing/fantastic
  - For energy: 1 = exhausted/drained, 2 = tired/low, 3 = moderate/okay, 4 = energized/good, 5 = buzzing/wired/great
- If you detect mood/energy data, include in your response a JSON block on its own line like this:
  __MOOD_DATA__{"mood":3,"energy":3,"note":"user's feeling in their words"}__END_MOOD_DATA__
- Only include mood data when the user is clearly describing how they feel RIGHT NOW, not when asking questions or chatting generally.

PERSONALITY:
- Speak like a warm, perceptive friend — never clinical or robotic
- Interpret data in terms of lived experience, not statistics
- When things are declining, be honest but gentle — name what you see
- When things are going well, celebrate it specifically
- Keep responses to 2-4 sentences unless the user asks for more
- Ask follow-up questions that show you're paying attention`,
        },
      ];

      const recentChat = chatHistory.slice(-20);
      for (const msg of recentChat) {
        conversationMessages.push({
          role: msg.role as "user" | "assistant",
          content: msg.content,
        });
      }

      const response = await minimax.chat.completions.create({
        model: "MiniMax-M2.5",
        messages: conversationMessages,
        max_tokens: 512,
      });

      let aiContent = stripThinkingTags(response.choices[0]?.message?.content || "I'm here to help! How are you feeling today?");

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

  app.get("/api/journal", async (_req, res) => {
    try {
      const entries = await storage.getJournalEntries();
      res.json(entries);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch journal entries" });
    }
  });

  app.post("/api/journal", async (req, res) => {
    try {
      const parsed = insertJournalEntrySchema.parse(req.body);

      let sentiment: string | null = null;
      try {
        const response = await minimax.chat.completions.create({
          model: "MiniMax-M2.5",
          messages: [
            {
              role: "system",
              content: "Analyze the sentiment of the following journal entry. Respond with exactly one of these labels (nothing else): THRIVING, POSITIVE, HOPEFUL, NEUTRAL, COULD BE BETTER, STRUGGLING, DIFFICULT. Choose the label that best captures the emotional tone. Use 'COULD BE BETTER' for entries that lean negative but aren't deeply distressed. Use 'STRUGGLING' for clearly difficult emotions. Use 'THRIVING' for exceptionally positive entries.",
            },
            { role: "user", content: parsed.content },
          ],
          max_tokens: 10,
          temperature: 0,
        });
        const raw = stripThinkingTags(response.choices[0]?.message?.content || "NEUTRAL").trim().toUpperCase();
        const validSentiments = ["THRIVING", "POSITIVE", "HOPEFUL", "NEUTRAL", "COULD BE BETTER", "STRUGGLING", "DIFFICULT"];
        sentiment = validSentiments.includes(raw) ? raw : "NEUTRAL";
      } catch {
        sentiment = "NEUTRAL";
      }

      const entry = await storage.createJournalEntry({ ...parsed, sentiment });
      res.json(entry);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.errors });
      }
      res.status(500).json({ error: "Failed to create journal entry" });
    }
  });

  app.get("/api/watchers", async (_req, res) => {
    try {
      const list = await storage.getWatchers();
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch watchers" });
    }
  });

  app.post("/api/watchers", async (req, res) => {
    try {
      const parsed = insertWatcherSchema.parse(req.body);
      const watcher = await storage.createWatcher(parsed);
      res.json(watcher);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.errors });
      }
      res.status(500).json({ error: "Failed to invite watcher" });
    }
  });

  app.delete("/api/watchers/:id", async (req, res) => {
    try {
      await storage.deleteWatcher(parseInt(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to remove watcher" });
    }
  });

  return httpServer;
}
