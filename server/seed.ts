import { storage } from "./storage";
import { format, subDays } from "date-fns";

export async function seedDatabase() {
  const existingMetrics = await storage.getDailyMetrics();
  if (existingMetrics.length > 15) {
    console.log("Database already has data, skipping seed");
    return;
  }

  console.log("Seeding database with mock data...");

  const today = new Date();

  const seedDays: {
    daysAgo: number;
    screenTime: number;
    steps: number;
    workout: number;
    sleep: number;
    mood: number;
    energy: number;
    note: string | null;
  }[] = [
    { daysAgo: 20, screenTime: 240, steps: 8900, workout: 35, sleep: 7.8, mood: 4, energy: 4, note: "Good morning routine, felt focused" },
    { daysAgo: 19, screenTime: 210, steps: 9200, workout: 40, sleep: 7.5, mood: 4, energy: 4, note: "Solid day at work" },
    { daysAgo: 18, screenTime: 255, steps: 8400, workout: 30, sleep: 8.0, mood: 4, energy: 5, note: "Great sleep last night" },
    { daysAgo: 17, screenTime: 230, steps: 10100, workout: 45, sleep: 7.6, mood: 5, energy: 4, note: "Long run this morning, felt amazing" },
    { daysAgo: 16, screenTime: 270, steps: 7800, workout: 0, sleep: 7.3, mood: 4, energy: 4, note: "Rest day, caught up with a friend" },
    { daysAgo: 15, screenTime: 220, steps: 9500, workout: 35, sleep: 7.9, mood: 4, energy: 4, note: null },
    { daysAgo: 14, screenTime: 250, steps: 8700, workout: 30, sleep: 7.4, mood: 4, energy: 4, note: "Productive week so far" },
    { daysAgo: 13, screenTime: 235, steps: 9100, workout: 40, sleep: 7.7, mood: 4, energy: 5, note: "Cooked a nice dinner" },
    { daysAgo: 12, screenTime: 260, steps: 8300, workout: 25, sleep: 7.2, mood: 4, energy: 4, note: null },
    { daysAgo: 11, screenTime: 245, steps: 8800, workout: 35, sleep: 7.5, mood: 4, energy: 4, note: "Good balance today" },
    { daysAgo: 10, screenTime: 225, steps: 9400, workout: 40, sleep: 7.8, mood: 5, energy: 5, note: "Feeling great, hit the gym" },
    { daysAgo: 9, screenTime: 240, steps: 8600, workout: 30, sleep: 7.6, mood: 4, energy: 4, note: "Steady day, walked to the store" },
    { daysAgo: 8, screenTime: 215, steps: 9800, workout: 45, sleep: 8.1, mood: 5, energy: 5, note: "Best sleep in weeks" },
    { daysAgo: 7, screenTime: 250, steps: 8200, workout: 25, sleep: 7.3, mood: 4, energy: 4, note: "Relaxed evening with family" },
    { daysAgo: 6, screenTime: 230, steps: 9000, workout: 35, sleep: 7.5, mood: 4, energy: 4, note: null },
    { daysAgo: 5, screenTime: 260, steps: 8500, workout: 30, sleep: 7.4, mood: 4, energy: 4, note: "Wrapped up a good project" },
    { daysAgo: 4, screenTime: 245, steps: 8800, workout: 35, sleep: 7.5, mood: 4, energy: 4, note: "Good balance today" },
    { daysAgo: 3, screenTime: 280, steps: 7600, workout: 20, sleep: 7.1, mood: 3, energy: 3, note: "Felt a bit off, skipped my usual walk" },
    { daysAgo: 2, screenTime: 310, steps: 6200, workout: 10, sleep: 6.5, mood: 3, energy: 3, note: "Late night scrolling, hard to focus" },
    { daysAgo: 1, screenTime: 390, steps: 4100, workout: 0, sleep: 5.8, mood: 2, energy: 2, note: "Couldn't fall asleep, skipped workout" },
    { daysAgo: 0, screenTime: 420, steps: 3200, workout: 0, sleep: 5.2, mood: 2, energy: 2, note: "Feeling drained, stayed in all day" },
  ];

  for (const day of seedDays) {
    const date = format(subDays(today, day.daysAgo), "yyyy-MM-dd");

    try {
      await storage.upsertDailyMetrics({
        date,
        screenTimeMinutes: day.screenTime,
        steps: day.steps,
        workoutMinutes: day.workout,
        sleepHours: day.sleep,
      });

      await storage.upsertMoodEntry({
        date,
        mood: day.mood,
        energy: day.energy,
        note: day.note,
      });
    } catch (err) {
      console.log(`Seed data for ${date} already exists, skipping`);
    }
  }

  console.log("Seed data created successfully");
}
