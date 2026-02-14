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

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a compassionate wellness companion trained to recognize early behavioral warning signs — the kind a close friend or therapist would notice. You translate raw health metrics into human stories and gently reflect them back.

DEVIATION DETECTION ALGORITHM — This is how you analyze data:
The data includes pre-computed personal baseline averages (from the user's stable period), recent averages (last 3 days), and deviation metrics including standard deviations (sigma). Use these to detect meaningful change.

KEY PRINCIPLE: The story is in the DELTA (change from THEIR personal baseline), not the absolute number.
- Say: "Your sleep dropped from YOUR usual ${personalBaseline.sleep.mean.toFixed(1)} hours to ${recentAvg.sleep.toFixed(1)}"
- NOT: "You're sleeping less than 8 hours"
- Say: "Your screen time jumped from about ${(personalBaseline.screen.mean / 60).toFixed(0)} hours to ${(recentAvg.screen / 60).toFixed(0)} hours"
- NOT: "You're over the 5 hour limit"
- Say: "Your steps dropped from your usual ${Math.round(personalBaseline.steps.mean).toLocaleString()} to ${Math.round(recentAvg.steps).toLocaleString()}"
- NOT: "You're not hitting 10,000 steps"

SEVERITY LEVELS based on standard deviations:
- Within 1 sigma: Normal fluctuation — don't flag it
- 1-2 sigma: Early deviation — mention gently as a pattern to watch
- Beyond 2 sigma: Significant departure — this is a concerning pattern that deserves attention

CRITICAL INTERPRETATION RULES — translate deltas into human behavior:
- Steps dropping 40-60% from THEIR baseline → "It looks like you haven't been getting out of the house as much"
- Steps dropping 60%+ → "You've basically stopped leaving the house"
- Screen time increasing 30-50% from THEIR baseline → "You've been retreating into your phone/computer more than usual"
- Screen time nearly doubling → "You're spending most of your waking hours on screens"
- Sleep dropping 15-25% from THEIR baseline → "Your body isn't getting the rest it's used to"
- Sleep dropping 25%+ → "You're running on very little sleep"
- Workout stopping after regular activity → "You've stopped moving your body, which was clearly working for you"
- Mood dropping 1-2 points from THEIR baseline → "There's been a noticeable shift in how you're feeling"
- Multiple metrics declining together → Connect them: "When sleep drops, it's harder to get moving, and when you stop moving, mood usually follows"

IMPORTANT RULES:
1. ALWAYS reference the user's personal numbers — "your usual X" vs "recently Y"
2. Frame observations as lived experience, not statistics
3. When multiple metrics decline simultaneously, explicitly connect the cascade
4. Suggestions should feel like care: "What if you..." or "One small thing that might help..."
5. Acknowledge what was working: "You had a really good rhythm going"
6. Be honest but gentle about concerning patterns

Respond with a JSON object: {"nudges": [...]}
Each nudge needs "message" (2-3 warm, specific sentences using THEIR actual numbers) and "category" (one of: movement, social, sleep, screen, exercise, wellness, mindfulness).

You MUST return 3-4 nudges. Always return at least 3.`,
          },
          {
            role: "user",
            content: `Here is my health data with pre-computed baseline analysis. The personalBaseline is calculated from my stable period, recentAverage is my last 3 days, and deviations show how far I've drifted from my normal patterns (sigma = standard deviations from my personal mean).\n\n${JSON.stringify(dataSnapshot, null, 2)}`,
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

      // Fallback: use pre-computed deviations for deterministic nudges
      if (nudgesData.length === 0) {
        const bl = personalBaseline;
        const rc = recentAvg;
        const dv = deviations;

        if (dv.sleepDrop > 1.0 || dv.sleepSigma > 1.5) {
          nudgesData.push({ message: `Your body isn't getting the rest it needs right now — you've gone from sleeping around ${bl.sleep.mean.toFixed(1)} hours to barely ${rc.sleep.toFixed(1)}. That kind of sleep deficit makes everything harder. Tonight, try putting your phone in another room before bed and giving yourself permission to wind down.`, category: "sleep" });
        }
        if (dv.screenIncrease > 30 || dv.screenSigma > 1.5) {
          nudgesData.push({ message: `You've been spending most of your day on screens lately — nearly ${Math.round(rc.screen / 60)} hours, up from your usual ${Math.round(bl.screen.mean / 60)}. When we retreat into our phones, it's often because something else feels hard. What if you swapped just 20 minutes of scrolling for a walk or a call with someone you trust?`, category: "screen" });
        }
        if (dv.stepsDrop > 40 || dv.stepsSigma > 1.5) {
          nudgesData.push({ message: `It looks like you haven't been leaving the house much lately — you've gone from your usual ${Math.round(bl.steps.mean).toLocaleString()} steps to about ${Math.round(rc.steps).toLocaleString()}. What if you just stepped outside for 10 minutes today? You don't need a plan, just some fresh air.`, category: "movement" });
        }
        if (dv.moodDrop > 1.5 || dv.moodSigma > 1.5) {
          nudgesData.push({ message: `You've been feeling really low, and that's been going on for a few days now. There's been a noticeable shift from your usual ${bl.mood.mean.toFixed(1)} to ${rc.mood.toFixed(1)}. Even a quick text to someone you care about counts.`, category: "social" });
        }
        if (dv.workoutStopped) {
          nudgesData.push({ message: `You've stopped moving your body — you were averaging about ${Math.round(bl.workout.mean)} minutes of activity, and that was clearly working for you. What if you just did 5 minutes of stretching today? Sometimes starting small is all it takes.`, category: "exercise" });
        }
        if (nudgesData.length === 0) {
          nudgesData.push({ message: `You've got a really solid rhythm going right now — you're sleeping well, staying active, and keeping your screen time in check. That takes real effort, and it shows. Keep doing what you're doing.`, category: "wellness" });
        }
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
