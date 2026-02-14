import type { MoodEntry, DailyMetrics } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { computeWellnessScore } from "@/components/today-summary";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { format, subDays } from "date-fns";
import { useMemo } from "react";

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md bg-popover border border-popover-border p-3 shadow-md">
      <p className="text-xs font-medium text-muted-foreground mb-1">
        {label}
      </p>
      {payload.map((entry: any, i: number) => (
        <p key={i} className="text-sm" style={{ color: entry.color }}>
          {entry.name}: <span className="font-semibold">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

function avg(values: (number | null)[]): number | null {
  const valid = values.filter((v): v is number => v !== null && v > 0);
  if (valid.length === 0) return null;
  return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10;
}

export function MetricsCharts({
  metrics,
  moodEntries,
  isLoading,
  view,
}: {
  metrics: DailyMetrics[];
  moodEntries: MoodEntry[];
  isLoading: boolean;
  view: "overview" | "mood" | "activity";
}) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="p-6">
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const last21Days = Array.from({ length: 21 }, (_, i) => {
    const date = subDays(new Date(), 20 - i);
    const dateStr = format(date, "yyyy-MM-dd");
    const metric = metrics.find((m) => m.date === dateStr);
    const mood = moodEntries.find((m) => m.date === dateStr);

    const wellness = computeWellnessScore(mood, metric);

    return {
      date: format(date, "MMM d"),
      rawDate: dateStr,
      screenTime: metric?.screenTimeMinutes ? Math.round(metric.screenTimeMinutes / 60 * 10) / 10 : null,
      steps: metric?.steps || null,
      workout: metric?.workoutMinutes || null,
      sleep: metric?.sleepHours || null,
      mood: mood?.mood || null,
      energy: mood?.energy || null,
      wellnessScore: wellness.score > 0 ? wellness.score : null,
    };
  });

  const baselineWindow = last21Days.slice(0, 12);
  const baselines = {
    wellnessScore: avg(baselineWindow.map(d => d.wellnessScore)),
    mood: avg(baselineWindow.map(d => d.mood)),
    energy: avg(baselineWindow.map(d => d.energy)),
    sleep: avg(baselineWindow.map(d => d.sleep)),
    screenTime: avg(baselineWindow.map(d => d.screenTime)),
    steps: avg(baselineWindow.map(d => d.steps)),
    workout: avg(baselineWindow.map(d => d.workout)),
  };

  const refLineStyle = {
    strokeDasharray: "6 3",
    strokeWidth: 1.5,
    strokeOpacity: 0.6,
  };

  if (view === "overview") {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overall Wellness Score (21 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64" data-testid="chart-wellness-score">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={last21Days}>
                  <defs>
                    <linearGradient id="wellnessGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-5))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  {baselines.wellnessScore !== null && (
                    <ReferenceLine
                      y={baselines.wellnessScore}
                      stroke="hsl(var(--muted-foreground))"
                      label={{ value: `Baseline ${baselines.wellnessScore}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                      {...refLineStyle}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="wellnessScore"
                    name="Wellness Score"
                    stroke="hsl(var(--chart-5))"
                    fill="url(#wellnessGrad)"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3, fill: "hsl(var(--chart-5))" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Emotional State (21 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64" data-testid="chart-mood-energy">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={last21Days}>
                  <defs>
                    <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="energyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  {baselines.mood !== null && (
                    <ReferenceLine
                      y={baselines.mood}
                      stroke="hsl(var(--chart-1))"
                      label={{ value: `Mood ${baselines.mood}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-1))" }}
                      {...refLineStyle}
                    />
                  )}
                  {baselines.energy !== null && (
                    <ReferenceLine
                      y={baselines.energy}
                      stroke="hsl(var(--chart-2))"
                      label={{ value: `Energy ${baselines.energy}`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-2))" }}
                      {...refLineStyle}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="mood"
                    name="How You're Feeling"
                    stroke="hsl(var(--chart-1))"
                    fill="url(#moodGrad)"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3, fill: "hsl(var(--chart-1))" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="energy"
                    name="Energy Level"
                    stroke="hsl(var(--chart-2))"
                    fill="url(#energyGrad)"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3, fill: "hsl(var(--chart-2))" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Screen Time vs. Sleep Quality (21 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64" data-testid="chart-screen-sleep">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={last21Days}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  {baselines.screenTime !== null && (
                    <ReferenceLine
                      y={baselines.screenTime}
                      stroke="hsl(var(--chart-4))"
                      label={{ value: `Screen ${baselines.screenTime}h`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-4))" }}
                      {...refLineStyle}
                    />
                  )}
                  {baselines.sleep !== null && (
                    <ReferenceLine
                      y={baselines.sleep}
                      stroke="hsl(var(--chart-3))"
                      label={{ value: `Sleep ${baselines.sleep}h`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-3))" }}
                      {...refLineStyle}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="screenTime"
                    name="Hours on Screens"
                    stroke="hsl(var(--chart-4))"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3, fill: "hsl(var(--chart-4))" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="sleep"
                    name="Hours of Rest"
                    stroke="hsl(var(--chart-3))"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3, fill: "hsl(var(--chart-3))" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (view === "mood") {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Emotional State History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72" data-testid="chart-mood-history">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last21Days}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                {baselines.mood !== null && (
                  <ReferenceLine
                    y={baselines.mood}
                    stroke="hsl(var(--chart-1))"
                    label={{ value: `Mood ${baselines.mood}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-1))" }}
                    {...refLineStyle}
                  />
                )}
                {baselines.energy !== null && (
                  <ReferenceLine
                    y={baselines.energy}
                    stroke="hsl(var(--chart-2))"
                    label={{ value: `Energy ${baselines.energy}`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-2))" }}
                    {...refLineStyle}
                  />
                )}
                <Bar dataKey="mood" name="How You're Feeling" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="energy" name="Energy Level" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Getting Out & Body Movement (21 Days)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64" data-testid="chart-steps-workout">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last21Days}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                {baselines.steps !== null && (
                  <ReferenceLine
                    yAxisId="left"
                    y={baselines.steps}
                    stroke="hsl(var(--chart-1))"
                    label={{ value: `Steps ${Math.round(baselines.steps).toLocaleString()}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-1))" }}
                    {...refLineStyle}
                  />
                )}
                {baselines.workout !== null && (
                  <ReferenceLine
                    yAxisId="right"
                    y={baselines.workout}
                    stroke="hsl(var(--chart-2))"
                    label={{ value: `Exercise ${baselines.workout}m`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-2))" }}
                    {...refLineStyle}
                  />
                )}
                <Bar yAxisId="left" dataKey="steps" name="Steps (Getting Out)" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="workout" name="Exercise (min)" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Time Spent on Screens
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64" data-testid="chart-screen-time">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last21Days}>
                <defs>
                  <linearGradient id="screenGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-4))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-4))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip content={<CustomTooltip />} />
                {baselines.screenTime !== null && (
                  <ReferenceLine
                    y={baselines.screenTime}
                    stroke="hsl(var(--muted-foreground))"
                    label={{ value: `Baseline ${baselines.screenTime}h`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    {...refLineStyle}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="screenTime"
                  name="Hours on Screens"
                  stroke="hsl(var(--chart-4))"
                  fill="url(#screenGrad)"
                  strokeWidth={2}
                  connectNulls
                  dot={{ r: 3, fill: "hsl(var(--chart-4))" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
