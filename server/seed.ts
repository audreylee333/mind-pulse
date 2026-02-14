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
    // === BASELINE PERIOD (Days 20-9): Stable with natural ±10-15% variability ===
    // Weekday patterns: structured routines, consistent workouts
    // Weekend patterns: slightly more screen time, fewer steps, variable workouts
    // Includes 1-2 outlier days that don't break the pattern

    // Day 20 (Weekday) - solid routine day
    { daysAgo: 20, screenTime: 245, steps: 8900, workout: 35, sleep: 7.8, mood: 4, energy: 4, note: "Good morning routine, felt focused" },
    // Day 19 (Weekday) - strong day
    { daysAgo: 19, screenTime: 220, steps: 9400, workout: 40, sleep: 7.5, mood: 4, energy: 4, note: "Solid day at work" },
    // Day 18 (Weekend) - relaxed, more screen time, fewer steps
    { daysAgo: 18, screenTime: 290, steps: 7200, workout: 0, sleep: 8.2, mood: 4, energy: 5, note: "Lazy weekend morning, slept in" },
    // Day 17 (Weekend) - active weekend day
    { daysAgo: 17, screenTime: 270, steps: 10100, workout: 45, sleep: 7.6, mood: 5, energy: 4, note: "Long run this morning, felt amazing" },
    // Day 16 (Weekday) - normal
    { daysAgo: 16, screenTime: 235, steps: 8600, workout: 30, sleep: 7.3, mood: 4, energy: 4, note: "Back to the grind" },
    // Day 15 (Weekday) - slightly off but normal fluctuation
    { daysAgo: 15, screenTime: 260, steps: 7800, workout: 0, sleep: 7.0, mood: 3, energy: 4, note: "Rest day, caught up with a friend" },
    // Day 14 (Weekday) - good day
    { daysAgo: 14, screenTime: 230, steps: 9200, workout: 35, sleep: 7.9, mood: 4, energy: 4, note: "Productive week so far" },
    // Day 13 (Weekday) - strong day
    { daysAgo: 13, screenTime: 215, steps: 9500, workout: 40, sleep: 7.7, mood: 4, energy: 5, note: "Cooked a nice dinner" },
    // Day 12 (Weekend) - relaxed weekend
    { daysAgo: 12, screenTime: 285, steps: 6800, workout: 0, sleep: 8.0, mood: 4, energy: 4, note: "Movie night, stayed up a bit" },
    // Day 11 (Weekend) - outlier: one-off bad night but bounces back
    { daysAgo: 11, screenTime: 300, steps: 7100, workout: 25, sleep: 6.2, mood: 3, energy: 3, note: "Rough night, neighbor was noisy" },
    // Day 10 (Weekday) - bounced back strong
    { daysAgo: 10, screenTime: 225, steps: 9800, workout: 45, sleep: 7.8, mood: 5, energy: 5, note: "Feeling great, hit the gym hard" },
    // Day 9 (Weekday) - solid baseline day
    { daysAgo: 9, screenTime: 240, steps: 8800, workout: 30, sleep: 7.6, mood: 4, energy: 4, note: "Steady day, walked to the store" },

    // === PHASE 1: DEVIATION DETECTION (Days 8-4) ===
    // Gradual decline from personal baseline
    // Screen: +30-50% increase (avg ~245 → 320-370)
    // Steps: -40-60% decrease (avg ~8700 → 4500-5500)
    // Workout: drops from 3-4x/week → sporadic
    // Sleep: -15-25% (avg ~7.5 → 5.8-6.5)
    // Mood: drops 1-2 points (4 → 3 then 2)
    // Energy: drops 1-2 points (4 → 3 then 2)

    // Day 8 - first signs: slightly worse sleep, less movement
    { daysAgo: 8, screenTime: 310, steps: 6400, workout: 15, sleep: 6.8, mood: 3, energy: 3, note: "Didn't sleep great, skipped morning walk" },
    // Day 7 - screen time creeping up, steps dropping
    { daysAgo: 7, screenTime: 330, steps: 5500, workout: 0, sleep: 6.4, mood: 3, energy: 3, note: "Stayed on the couch most of the day" },
    // Day 6 - continuing to slide
    { daysAgo: 6, screenTime: 345, steps: 5100, workout: 10, sleep: 6.1, mood: 3, energy: 2, note: "Hard to get motivated" },
    // Day 5 - mood starting to dip lower
    { daysAgo: 5, screenTime: 360, steps: 4500, workout: 0, sleep: 5.8, mood: 2, energy: 2, note: "Cancelled plans, didn't feel like going out" },
    // Day 4 - deepening but not yet at worst
    { daysAgo: 4, screenTime: 370, steps: 4200, workout: 0, sleep: 5.5, mood: 2, energy: 2, note: "Scrolling late again, can't focus" },

    // === PHASE 2: SIGNIFICANT DEVIATION (Days 3-0) ===
    // Clear departure: outside 2 standard deviations from personal mean
    // Multiple metrics simultaneously at worst levels
    // Persisting 3+ consecutive days
    // Screen: 400-450min (nearly double baseline)
    // Steps: 2000-3200 (barely leaving the house)
    // Workout: 0 across the board
    // Sleep: 4.5-5.2h (severe deficit)
    // Mood: 1-2 (sustained low)

    // Day 3 - everything drops further
    { daysAgo: 3, screenTime: 400, steps: 3200, workout: 0, sleep: 5.2, mood: 2, energy: 2, note: "Barely left the bedroom" },
    // Day 2 - sustained low
    { daysAgo: 2, screenTime: 420, steps: 2800, workout: 0, sleep: 4.8, mood: 1, energy: 1, note: "Everything feels heavy" },
    // Day 1 - persisting
    { daysAgo: 1, screenTime: 440, steps: 2200, workout: 0, sleep: 4.5, mood: 1, energy: 1, note: "Couldn't get out of bed until noon" },
    // Day 0 (today) - current state
    { daysAgo: 0, screenTime: 450, steps: 2000, workout: 0, sleep: 4.6, mood: 1, energy: 1, note: "Feeling drained, stayed in all day" },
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
