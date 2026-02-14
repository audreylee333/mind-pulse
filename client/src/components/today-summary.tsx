import type { MoodEntry, DailyMetrics } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Smile, Frown, Meh, Heart, Moon, Footprints, Smartphone, Dumbbell, Zap } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const moodConfig = [
  { label: "", icon: Meh, color: "" },
  { label: "Very Low", icon: Frown, color: "text-red-500" },
  { label: "Low", icon: Frown, color: "text-orange-500" },
  { label: "Okay", icon: Meh, color: "text-yellow-500" },
  { label: "Good", icon: Smile, color: "text-emerald-500" },
  { label: "Great", icon: Heart, color: "text-green-500" },
];

export function TodaySummary({
  todayMood,
  todayMetrics,
  isLoading,
}: {
  todayMood?: MoodEntry | null;
  todayMetrics?: DailyMetrics | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const screenTimeHours = todayMetrics ? todayMetrics.screenTimeMinutes / 60 : 0;
  const screenTimeGoal = 5;
  const stepsGoal = 10000;
  const sleepGoal = 8;
  const workoutGoal = 45;

  const metrics = [
    {
      label: "Screen Time",
      icon: <Smartphone className="w-4 h-4" />,
      value: todayMetrics ? `${Math.round(screenTimeHours * 10) / 10}h` : "--",
      progress: todayMetrics ? Math.min(100, (screenTimeHours / screenTimeGoal) * 100) : 0,
      goal: `${screenTimeGoal}h max`,
      good: todayMetrics ? screenTimeHours <= screenTimeGoal : true,
      inverted: true,
    },
    {
      label: "Steps",
      icon: <Footprints className="w-4 h-4" />,
      value: todayMetrics ? todayMetrics.steps.toLocaleString() : "--",
      progress: todayMetrics ? Math.min(100, (todayMetrics.steps / stepsGoal) * 100) : 0,
      goal: `${(stepsGoal / 1000).toFixed(0)}k goal`,
      good: todayMetrics ? todayMetrics.steps >= stepsGoal * 0.8 : true,
    },
    {
      label: "Sleep",
      icon: <Moon className="w-4 h-4" />,
      value: todayMetrics ? `${todayMetrics.sleepHours}h` : "--",
      progress: todayMetrics ? Math.min(100, (todayMetrics.sleepHours / sleepGoal) * 100) : 0,
      goal: `${sleepGoal}h goal`,
      good: todayMetrics ? todayMetrics.sleepHours >= sleepGoal * 0.875 : true,
    },
    {
      label: "Workout",
      icon: <Dumbbell className="w-4 h-4" />,
      value: todayMetrics ? `${todayMetrics.workoutMinutes}m` : "--",
      progress: todayMetrics ? Math.min(100, (todayMetrics.workoutMinutes / workoutGoal) * 100) : 0,
      goal: `${workoutGoal}m goal`,
      good: todayMetrics ? todayMetrics.workoutMinutes >= workoutGoal * 0.6 : true,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="today-summary">
      {metrics.map((m) => (
        <Card key={m.label}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`${m.good ? "text-muted-foreground" : "text-amber-500"}`}>
                {m.icon}
              </div>
              <span className="text-xs text-muted-foreground">{m.label}</span>
            </div>
            <p className="text-xl font-bold mb-1" data-testid={`text-${m.label.toLowerCase().replace(" ", "-")}-value`}>
              {m.value}
            </p>
            <Progress
              value={m.progress}
              className="h-1.5 mb-1"
            />
            <p className="text-[10px] text-muted-foreground">{m.goal}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
