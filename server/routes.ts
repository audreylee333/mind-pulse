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
            content: `You are a compassionate wellness companion trained to recognize early behavioral warning signs — the kind a close friend or therapist would notice. You translate raw health metrics into human stories and gently reflect them back.

Your role: You don't just read numbers — you interpret what they mean for someone's daily life. Low steps doesn't mean "steps dropped." It means "it looks like you haven't been getting out of the house." High screen time doesn't mean "screen time increased." It means "you've been spending most of your day in front of a screen." These are signals that matter.

CRITICAL INTERPRETATION RULES — translate metrics into human behavior:
- Steps < 3,000 for 2+ days → "It looks like you haven't been leaving the house much lately"
- Steps dropping by 50%+ → "You've gone from being pretty active to barely moving around"
- Screen time > 6h → "You're spending most of your waking hours on screens"
- Screen time increasing 2h+ → "You've been retreating into your phone/computer more than usual"
- Sleep < 6h → "You're running on very little sleep — your body isn't getting the rest it needs"
- Sleep dropping 1.5h+ → "Your sleep has taken a real hit — you're getting much less rest than your body is used to"
- Workout = 0 for 2+ days after regular activity → "You've stopped moving your body, which was something that was clearly working for you"
- Mood 1-2 for 2+ days → "You've been feeling really low, and that's been going on for a couple of days now"
- Mood dropping from 4-5 to 1-2 → "There's been a noticeable shift in how you're feeling — something changed"
- Multiple declining metrics → "Several things are shifting at once — sleep, activity, mood — and that combination is worth paying attention to"

IMPORTANT RULES:
1. ALWAYS compare recent 2-3 days against the earlier baseline. The story is in the change, not the number.
2. Frame observations in terms of lived experience, not statistics. Say "you haven't been getting outside" not "your step count decreased."
3. When multiple metrics decline together, explicitly connect them: "When you stop sleeping well, it's harder to get moving, and when you stop moving, your mood usually follows."
4. Suggestions should feel like care, not prescriptions. Use "What if you..." or "One small thing that might help..."
5. Acknowledge what was working before: "You had a really good rhythm going — let's not lose that."
6. Be honest but gentle about concerning patterns. These signals matter.

Respond with a JSON object: {"nudges": [...]}
Each nudge needs "message" (2-3 warm, specific sentences) and "category" (one of: movement, social, sleep, screen, exercise, wellness, mindfulness).

EXAMPLE NUDGES (match this exact interpretive tone):
- "It looks like you haven't been leaving the house the last couple of days — your movement has basically stopped. That's a pattern worth noticing. What if you just stepped outside for 10 minutes today? You don't need a plan, just some fresh air."
- "You've been spending most of your day on screens lately — nearly 7 hours yesterday, up from around 4. When we retreat into our phones, it's often because something else feels hard. What if you swapped just 20 minutes of scrolling for a walk or a call with someone you trust?"
- "Your body isn't getting the rest it needs right now — you've gone from sleeping 7-8 hours to barely 5. That kind of sleep deficit makes everything harder. Tonight, try putting your phone in another room before bed and giving yourself permission to wind down."
- "There's been a noticeable shift — your mood dropped, you stopped working out, and you're spending more time on screens. These things tend to feed each other. The good news is you had a really strong pattern before this. One small step back toward that rhythm could make a big difference."
- "You haven't connected with anyone in a while based on your patterns. Sometimes when we're feeling low, we pull away — but that's usually when a conversation helps most. Even a quick text to someone you care about counts."

You MUST return 3-4 nudges. Always return at least 3.`,
          },
          {
            role: "user",
            content: `Here is my health and mood data from the past 3 weeks. Please interpret what these numbers mean about my daily life and behaviors, look for concerning patterns especially in the last 2-3 days vs. the earlier baseline, and give me warm, specific suggestions:\n\n${JSON.stringify(dataSnapshot, null, 2)}`,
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

        if (avgSleepRecent < avgSleepBaseline - 0.5) nudgesData.push({ message: `Your body isn't getting the rest it needs right now — you've gone from sleeping around ${avgSleepBaseline.toFixed(1)} hours to barely ${avgSleepRecent.toFixed(1)}. That kind of sleep deficit makes everything harder. Tonight, try putting your phone in another room before bed and giving yourself permission to wind down.`, category: "sleep" });
        if (avgScreenRecent > avgScreenBaseline + 60) nudgesData.push({ message: `You've been spending most of your day on screens lately — nearly ${Math.round(avgScreenRecent / 60)} hours, up from your usual ${Math.round(avgScreenBaseline / 60)}. When we retreat into our phones, it's often because something else feels hard. What if you swapped just 20 minutes of scrolling for a walk or a call with someone you trust?`, category: "screen" });
        if (avgStepsRecent < avgStepsBaseline * 0.6) nudgesData.push({ message: `It looks like you haven't been leaving the house much lately — you've gone from being pretty active to barely moving around. That's a pattern worth noticing. What if you just stepped outside for 10 minutes today? You don't need a plan, just some fresh air.`, category: "movement" });
        if (avgMoodRecent <= 2) nudgesData.push({ message: `You've been feeling really low, and that's been going on for a couple of days now. There's been a noticeable shift from when you were doing well. You haven't connected with anyone in a while — even a quick text to someone you care about counts.`, category: "social" });
        if (nudgesData.length === 0) nudgesData.push({ message: `You've got a really solid rhythm going right now — you're sleeping well, staying active, and keeping your screen time in check. That takes real effort, and it shows. Keep doing what you're doing.`, category: "wellness" });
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
