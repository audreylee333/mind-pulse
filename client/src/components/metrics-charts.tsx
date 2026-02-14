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
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { format, subDays } from "date-fns";
import { useMemo } from "react";
import {
  Activity,
  Moon,
  Smartphone,
  Heart,
  Zap,
  Footprints,
  Dumbbell,
} from "lucide-react";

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

const chartAnimation = {
  animationDuration: 1800,
  animationBegin: 200,
  animationEasing: "ease-in-out" as const,
};

function ChartCard({
  icon: Icon,
  title,
  subtitle,
  testId,
  children,
}: {
  icon: any;
  title: string;
  subtitle?: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary/10">
            <Icon className="w-4 h-4 text-primary" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold" data-testid={`text-chart-title-${testId}`}>{title}</CardTitle>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64" data-testid={`chart-${testId}`}>
          {children}
        </div>
      </CardContent>
    </Card>
  );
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
      date: format(date, "MMM dd"),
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
    strokeOpacity: 0.5,
  };

  const gridStyle = "3 3";
  const axisStyle = { fontSize: 11, fill: "hsl(var(--muted-foreground))" };

  if (view === "overview") {
    return (
      <div className="space-y-6">
        <ChartCard icon={Activity} title="Wellness Score" subtitle="Holistic health score over 21 days" testId="wellness-score">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={last21Days}>
              <defs>
                <linearGradient id="wellnessGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-5))" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(var(--chart-5))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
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
                strokeWidth={2.5}
                connectNulls
                dot={false}
                activeDot={{ r: 4, fill: "hsl(var(--chart-5))", stroke: "white", strokeWidth: 2 }}
                {...chartAnimation}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard icon={Heart} title="Emotional State" subtitle="Mood and energy tracking over 21 days" testId="mood-energy">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={last21Days}>
              <defs>
                <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="energyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <YAxis domain={[0, 5]} tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              {baselines.mood !== null && (
                <ReferenceLine y={baselines.mood} stroke="hsl(var(--chart-1))" label={{ value: `Mood ${baselines.mood}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-1))" }} {...refLineStyle} />
              )}
              {baselines.energy !== null && (
                <ReferenceLine y={baselines.energy} stroke="hsl(var(--chart-2))" label={{ value: `Energy ${baselines.energy}`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-2))" }} {...refLineStyle} />
              )}
              <Area type="monotone" dataKey="mood" name="How You're Feeling" stroke="hsl(var(--chart-1))" fill="url(#moodGrad)" strokeWidth={2.5} connectNulls dot={false} activeDot={{ r: 4, fill: "hsl(var(--chart-1))", stroke: "white", strokeWidth: 2 }} {...chartAnimation} />
              <Area type="monotone" dataKey="energy" name="Energy Level" stroke="hsl(var(--chart-2))" fill="url(#energyGrad)" strokeWidth={2} connectNulls dot={false} activeDot={{ r: 4, fill: "hsl(var(--chart-2))", stroke: "white", strokeWidth: 2 }} animationDuration={1800} animationBegin={600} animationEasing="ease-in-out" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard icon={Moon} title="Sleep Hygiene" subtitle="Hours slept vs Quality rating" testId="screen-sleep">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={last21Days}>
              <defs>
                <linearGradient id="sleepGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-3))" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(var(--chart-3))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <YAxis tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              {baselines.sleep !== null && (
                <ReferenceLine y={baselines.sleep} stroke="hsl(var(--muted-foreground))" label={{ value: `Baseline ${baselines.sleep}h`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} {...refLineStyle} />
              )}
              <Area type="monotone" dataKey="sleep" name="Hours of Rest" stroke="hsl(var(--chart-3))" fill="url(#sleepGrad)" strokeWidth={2.5} connectNulls dot={false} activeDot={{ r: 4, fill: "hsl(var(--chart-3))", stroke: "white", strokeWidth: 2 }} {...chartAnimation} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard icon={Smartphone} title="Screen Time" subtitle="Hours spent on screens daily" testId="screen-time-overview">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={last21Days}>
              <defs>
                <linearGradient id="screenGradOverview" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--chart-4))" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(var(--chart-4))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <YAxis tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              {baselines.screenTime !== null && (
                <ReferenceLine y={baselines.screenTime} stroke="hsl(var(--muted-foreground))" label={{ value: `Baseline ${baselines.screenTime}h`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} {...refLineStyle} />
              )}
              <Area type="monotone" dataKey="screenTime" name="Hours on Screens" stroke="hsl(var(--chart-4))" fill="url(#screenGradOverview)" strokeWidth={2.5} connectNulls dot={false} activeDot={{ r: 4, fill: "hsl(var(--chart-4))", stroke: "white", strokeWidth: 2 }} {...chartAnimation} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    );
  }

  if (view === "mood") {
    return (
      <ChartCard icon={Heart} title="Emotional State History" subtitle="Mood and energy bar comparison" testId="mood-history">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={last21Days}>
            <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <YAxis domain={[0, 5]} tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            {baselines.mood !== null && (
              <ReferenceLine y={baselines.mood} stroke="hsl(var(--chart-1))" label={{ value: `Mood ${baselines.mood}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-1))" }} {...refLineStyle} />
            )}
            {baselines.energy !== null && (
              <ReferenceLine y={baselines.energy} stroke="hsl(var(--chart-2))" label={{ value: `Energy ${baselines.energy}`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-2))" }} {...refLineStyle} />
            )}
            <Bar dataKey="mood" name="How You're Feeling" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} {...chartAnimation} />
            <Bar dataKey="energy" name="Energy Level" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} animationDuration={1800} animationBegin={400} animationEasing="ease-in-out" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    );
  }

  return (
    <div className="space-y-6">
      <ChartCard icon={Footprints} title="Getting Out & Body Movement" subtitle="Steps and exercise duration over 21 days" testId="steps-workout">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={last21Days}>
            <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <YAxis yAxisId="left" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <YAxis yAxisId="right" orientation="right" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            {baselines.steps !== null && (
              <ReferenceLine yAxisId="left" y={baselines.steps} stroke="hsl(var(--chart-1))" label={{ value: `Steps ${Math.round(baselines.steps).toLocaleString()}`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--chart-1))" }} {...refLineStyle} />
            )}
            {baselines.workout !== null && (
              <ReferenceLine yAxisId="right" y={baselines.workout} stroke="hsl(var(--chart-2))" label={{ value: `Exercise ${baselines.workout}m`, position: "insideBottomRight", fontSize: 10, fill: "hsl(var(--chart-2))" }} {...refLineStyle} />
            )}
            <Bar yAxisId="left" dataKey="steps" name="Steps (Getting Out)" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} {...chartAnimation} />
            <Bar yAxisId="right" dataKey="workout" name="Exercise (min)" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} animationDuration={1800} animationBegin={400} animationEasing="ease-in-out" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard icon={Smartphone} title="Time Spent on Screens" subtitle="Daily screen hours tracked" testId="screen-time">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={last21Days}>
            <defs>
              <linearGradient id="screenGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--chart-4))" stopOpacity={0.35} />
                <stop offset="95%" stopColor="hsl(var(--chart-4))" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray={gridStyle} stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="date" tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <YAxis tick={axisStyle} stroke="hsl(var(--border))" tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            {baselines.screenTime !== null && (
              <ReferenceLine y={baselines.screenTime} stroke="hsl(var(--muted-foreground))" label={{ value: `Baseline ${baselines.screenTime}h`, position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} {...refLineStyle} />
            )}
            <Area type="monotone" dataKey="screenTime" name="Hours on Screens" stroke="hsl(var(--chart-4))" fill="url(#screenGrad)" strokeWidth={2.5} connectNulls dot={false} activeDot={{ r: 4, fill: "hsl(var(--chart-4))", stroke: "white", strokeWidth: 2 }} {...chartAnimation} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
