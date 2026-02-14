import { storage } from "./storage";
import { format, subDays } from "date-fns";

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number, decimals = 1) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

export async function seedDatabase() {
  const existingMetrics = await storage.getDailyMetrics();
  if (existingMetrics.length > 5) {
    console.log("Database already has data, skipping seed");
    return;
  }

  console.log("Seeding database with mock data...");

  const today = new Date();

  for (let i = 13; i >= 0; i--) {
    const date = format(subDays(today, i), "yyyy-MM-dd");

    const dayOfWeek = subDays(today, i).getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    let screenTime: number;
    let steps: number;
    let workout: number;
    let sleep: number;
    let mood: number;
    let energy: number;

    if (i >= 10) {
      screenTime = randomInt(360, 480);
      steps = randomInt(4000, 7000);
      workout = randomInt(0, 20);
      sleep = randomFloat(5.5, 7.0);
      mood = randomInt(2, 3);
      energy = randomInt(2, 3);
    } else if (i >= 5) {
      screenTime = randomInt(280, 400);
      steps = randomInt(6000, 9000);
      workout = randomInt(15, 40);
      sleep = randomFloat(6.5, 7.5);
      mood = randomInt(3, 4);
      energy = randomInt(3, 4);
    } else {
      screenTime = randomInt(200, 340);
      steps = randomInt(7000, 12000);
      workout = isWeekend ? randomInt(30, 60) : randomInt(20, 45);
      sleep = randomFloat(7.0, 8.5);
      mood = randomInt(3, 5);
      energy = randomInt(3, 5);
    }

    if (isWeekend) {
      screenTime += randomInt(30, 90);
      steps -= randomInt(500, 1500);
    }

    try {
      await storage.upsertDailyMetrics({
        date,
        screenTimeMinutes: screenTime,
        steps: Math.max(steps, 1000),
        workoutMinutes: workout,
        sleepHours: sleep,
      });

      const notes = [
        "Felt productive today",
        "Had a great workout",
        "Stressed about work",
        "Relaxing day",
        "Couldn't sleep well",
        "Went for a long walk",
        "Meeting-heavy day",
        "Quality time with friends",
        null,
        null,
        null,
      ];

      await storage.upsertMoodEntry({
        date,
        mood,
        energy,
        note: notes[randomInt(0, notes.length - 1)],
      });
    } catch (err) {
      console.log(`Seed data for ${date} already exists, skipping`);
    }
  }

  console.log("Seed data created successfully");
}
