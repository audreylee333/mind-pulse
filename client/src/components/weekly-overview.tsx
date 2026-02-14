import type { MoodEntry, DailyMetrics } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { format, subDays, parseISO } from "date-fns";
import { TrendingUp, TrendingDown, Minus, Smile, Frown, Meh, Heart, Moon, Footprints, Smartphone, Dumbbell } from "lucide-react";

const moodIcons = [Meh, Frown, Frown, Meh, Smile, Heart];
const moodLabels = ["", "Very Low", "Low", "Okay", "Good", "Great"];
const moodColors = ["", "text-red-500", "text-orange-500", "text-yellow-500", "text-emerald-500", "text-green-500"];

export function WeeklyOverview({
  metrics,
  moodEntries,
  isLoading,
}: {
  metrics: DailyMetrics[];
  moodEntries: MoodEntry[];
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(new Date(), 6 - i);
    const dateStr = format(date, "yyyy-MM-dd");
    return {
      date,
      dateStr,
      dayLabel: format(date, "EEE"),
      dateLabel: format(date, "d"),
      metric: metrics.find((m) => m.date === dateStr),
      mood: moodEntries.find((m) => m.date === dateStr),
    };
  });

  const thisWeekMoods = last7Days.map((d) => d.mood?.mood).filter(Boolean) as number[];
  const avgMood = thisWeekMoods.length > 0
    ? Math.round((thisWeekMoods.reduce((a, b) => a + b, 0) / thisWeekMoods.length) * 10) / 10
    : null;

  const thisWeekSteps = last7Days.map((d) => d.metric?.steps).filter(Boolean) as number[];
  const avgSteps = thisWeekSteps.length > 0
    ? Math.round(thisWeekSteps.reduce((a, b) => a + b, 0) / thisWeekSteps.length)
    : null;

  const thisWeekSleep = last7Days.map((d) => d.metric?.sleepHours).filter(Boolean) as number[];
  const avgSleep = thisWeekSleep.length > 0
    ? Math.round((thisWeekSleep.reduce((a, b) => a + b, 0) / thisWeekSleep.length) * 10) / 10
    : null;

  const thisWeekScreen = last7Days.map((d) => d.metric?.screenTimeMinutes).filter(Boolean) as number[];
  const avgScreen = thisWeekScreen.length > 0
    ? Math.round(thisWeekScreen.reduce((a, b) => a + b, 0) / thisWeekScreen.length)
    : null;

  const isToday = (dateStr: string) => dateStr === format(new Date(), "yyyy-MM-dd");

  return (
    <Card data-testid="weekly-overview">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          This Week at a Glance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 mb-4">
          {last7Days.map((day) => {
            const MoodIcon = day.mood ? moodIcons[day.mood.mood] : Meh;
            const color = day.mood ? moodColors[day.mood.mood] : "text-muted-foreground/30";
            const today = isToday(day.dateStr);

            return (
              <div
                key={day.dateStr}
                className={`flex flex-col items-center gap-1 p-2 rounded-md ${
                  today ? "bg-primary/5 ring-1 ring-primary/20" : ""
                }`}
                data-testid={`day-cell-${day.dateStr}`}
              >
                <span className={`text-[10px] font-medium ${today ? "text-primary" : "text-muted-foreground"}`}>
                  {day.dayLabel}
                </span>
                <span className={`text-xs font-semibold ${today ? "text-foreground" : "text-muted-foreground"}`}>
                  {day.dateLabel}
                </span>
                <MoodIcon className={`w-5 h-5 ${color}`} />
                {day.metric && (
                  <span className="text-[9px] text-muted-foreground">
                    {(day.metric.steps / 1000).toFixed(1)}k
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <WeeklyStat
            label="Avg Mood"
            value={avgMood ? avgMood.toFixed(1) : "--"}
            sublabel={avgMood ? moodLabels[Math.round(avgMood)] : "No data"}
          />
          <WeeklyStat
            label="Avg Steps"
            value={avgSteps ? `${(avgSteps / 1000).toFixed(1)}k` : "--"}
            sublabel={avgSteps && avgSteps >= 8000 ? "On target" : "Below target"}
          />
          <WeeklyStat
            label="Avg Sleep"
            value={avgSleep ? `${avgSleep}h` : "--"}
            sublabel={avgSleep && avgSleep >= 7 ? "Healthy" : "Needs work"}
          />
          <WeeklyStat
            label="Avg Screen"
            value={avgScreen ? `${Math.round(avgScreen / 60)}h` : "--"}
            sublabel={avgScreen && avgScreen <= 300 ? "Moderate" : "High"}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function WeeklyStat({ label, value, sublabel }: { label: string; value: string; sublabel: string }) {
  return (
    <div className="p-3 rounded-md bg-accent/50 text-center">
      <p className="text-[10px] text-muted-foreground mb-0.5">{label}</p>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-[10px] text-muted-foreground">{sublabel}</p>
    </div>
  );
}
