import type { MoodEntry, DailyMetrics } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Smile, Frown, Meh, Heart, Moon, Footprints, Smartphone, Dumbbell, Zap, Shield } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

const moodConfig = [
  { label: "", icon: Meh, color: "" },
  { label: "Very Low", icon: Frown, color: "text-red-500" },
  { label: "Low", icon: Frown, color: "text-orange-500" },
  { label: "Okay", icon: Meh, color: "text-yellow-500" },
  { label: "Good", icon: Smile, color: "text-emerald-500" },
  { label: "Great", icon: Heart, color: "text-green-500" },
];

function computeWellnessScore(mood?: MoodEntry | null, metrics?: DailyMetrics | null): { score: number; label: string; color: string } {
  if (!mood && !metrics) return { score: 0, label: "No data", color: "text-muted-foreground" };

  let total = 0;
  let count = 0;

  if (mood) {
    total += (mood.mood / 5) * 100;
    count++;
    if (mood.energy) {
      total += (mood.energy / 5) * 100;
      count++;
    }
  }

  if (metrics) {
    const sleepScore = Math.min(100, (Number(metrics.sleepHours) / 8) * 100);
    total += sleepScore;
    count++;

    const stepsScore = Math.min(100, (metrics.steps / 10000) * 100);
    total += stepsScore;
    count++;

    const screenScore = Math.max(0, 100 - ((metrics.screenTimeMinutes - 180) / 240) * 100);
    total += Math.max(0, Math.min(100, screenScore));
    count++;

    const workoutScore = Math.min(100, (metrics.workoutMinutes / 45) * 100);
    total += workoutScore;
    count++;
  }

  const score = count > 0 ? Math.round(total / count) : 0;

  if (score >= 80) return { score, label: "Thriving", color: "text-emerald-600 dark:text-emerald-400" };
  if (score >= 60) return { score, label: "Doing well", color: "text-blue-600 dark:text-blue-400" };
  if (score >= 40) return { score, label: "Mixed signals", color: "text-amber-600 dark:text-amber-400" };
  if (score >= 20) return { score, label: "Needs attention", color: "text-orange-600 dark:text-orange-400" };
  return { score, label: "Concerning", color: "text-red-600 dark:text-red-400" };
}

export { computeWellnessScore };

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
      <div className="space-y-4">
        <Card>
          <CardContent className="p-4">
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const wellness = computeWellnessScore(todayMood, todayMetrics);
  const screenTimeHours = todayMetrics ? todayMetrics.screenTimeMinutes / 60 : 0;
  const stepsGoal = 10000;
  const sleepGoal = 8;
  const workoutGoal = 45;
  const screenTimeGoal = 5;

  const sleepQuality = todayMetrics
    ? Math.round(Math.min(100, (Number(todayMetrics.sleepHours) / sleepGoal) * 100))
    : 0;

  const activityLevel = todayMetrics
    ? Math.round(Math.min(100, (todayMetrics.steps / stepsGoal) * 100))
    : 0;

  const metrics = [
    {
      label: "Time Away from Screens",
      icon: <Smartphone className="w-4 h-4" />,
      value: todayMetrics ? `${Math.round(screenTimeHours * 10) / 10}h on screen` : "--",
      progress: todayMetrics ? Math.min(100, (screenTimeHours / screenTimeGoal) * 100) : 0,
      detail: todayMetrics
        ? screenTimeHours > 6 ? "Mostly on screens today" : screenTimeHours > 4 ? "Moderate screen use" : "Good screen balance"
        : "No data yet",
      good: todayMetrics ? screenTimeHours <= screenTimeGoal : true,
      inverted: true,
    },
    {
      label: "Getting Out & Moving",
      icon: <Footprints className="w-4 h-4" />,
      value: todayMetrics ? todayMetrics.steps.toLocaleString() + " steps" : "--",
      progress: todayMetrics ? Math.min(100, (todayMetrics.steps / stepsGoal) * 100) : 0,
      detail: todayMetrics
        ? todayMetrics.steps < 3000 ? "Mostly stayed in today" : todayMetrics.steps < 6000 ? "Some movement" : "Active day"
        : "No data yet",
      good: todayMetrics ? todayMetrics.steps >= stepsGoal * 0.6 : true,
    },
    {
      label: "Sleep Quality Score",
      icon: <Moon className="w-4 h-4" />,
      value: todayMetrics ? `${todayMetrics.sleepHours}h` : "--",
      progress: todayMetrics ? Math.min(100, (Number(todayMetrics.sleepHours) / sleepGoal) * 100) : 0,
      detail: todayMetrics
        ? Number(todayMetrics.sleepHours) < 6 ? "Body needs more rest" : Number(todayMetrics.sleepHours) < 7 ? "A little short" : "Well rested"
        : "No data yet",
      good: todayMetrics ? Number(todayMetrics.sleepHours) >= sleepGoal * 0.875 : true,
    },
    {
      label: "Body Movement",
      icon: <Dumbbell className="w-4 h-4" />,
      value: todayMetrics ? `${todayMetrics.workoutMinutes}m` : "--",
      progress: todayMetrics ? Math.min(100, (todayMetrics.workoutMinutes / workoutGoal) * 100) : 0,
      detail: todayMetrics
        ? todayMetrics.workoutMinutes === 0 ? "No exercise today" : todayMetrics.workoutMinutes < 20 ? "Light activity" : "Great session"
        : "No data yet",
      good: todayMetrics ? todayMetrics.workoutMinutes >= workoutGoal * 0.5 : true,
    },
  ];

  return (
    <div className="space-y-4">
      <Card data-testid="wellness-score-card">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-14 h-14 rounded-md bg-accent ${wellness.color}`}>
              <Shield className="w-7 h-7" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <p className="text-xs text-muted-foreground">Overall Wellness Score</p>
                <Badge variant="secondary" className={`text-xs ${wellness.color}`} data-testid="badge-wellness-label">
                  {wellness.label}
                </Badge>
              </div>
              <div className="flex items-end gap-2">
                <p className={`text-3xl font-bold ${wellness.color}`} data-testid="text-wellness-score">
                  {wellness.score > 0 ? wellness.score : "--"}
                </p>
                <p className="text-sm text-muted-foreground mb-1">/ 100</p>
              </div>
              <Progress value={wellness.score} className="h-2 mt-1" />
            </div>
          </div>
        </CardContent>
      </Card>

      <div data-testid="today-summary">
        <p className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4" />
          Today vs. Over Time Comparison
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <Card key={m.label}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`${m.good ? "text-muted-foreground" : "text-amber-500"}`}>
                    {m.icon}
                  </div>
                  <span className="text-xs text-muted-foreground">{m.label}</span>
                </div>
                <p className="text-xl font-bold mb-1" data-testid={`text-${m.label.toLowerCase().replace(/ /g, "-")}-value`}>
                  {m.value}
                </p>
                <Progress
                  value={m.progress}
                  className="h-1.5 mb-1"
                />
                <p className="text-[10px] text-muted-foreground">{m.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
