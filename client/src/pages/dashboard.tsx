import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { MoodEntry, DailyMetrics, AiNudge } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoodLogger } from "@/components/mood-logger";
import { MetricsCharts } from "@/components/metrics-charts";
import { NudgePanel } from "@/components/nudge-panel";
import { WeeklyOverview } from "@/components/weekly-overview";
import { TodaySummary } from "@/components/today-summary";
import { Chatbot } from "@/components/chatbot";
import {
  Activity,
  Brain,
  Moon,
  Smartphone,
  Footprints,
  Dumbbell,
  TrendingUp,
  Sparkles,
  Heart,
  Sun,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { useState } from "react";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("overview");

  const today = format(new Date(), "yyyy-MM-dd");

  const { data: moodEntries, isLoading: moodLoading } = useQuery<MoodEntry[]>({
    queryKey: ["/api/mood-entries"],
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery<DailyMetrics[]>({
    queryKey: ["/api/metrics"],
  });

  const { data: nudges, isLoading: nudgesLoading } = useQuery<AiNudge[]>({
    queryKey: ["/api/nudges"],
  });

  const { data: todayMood } = useQuery<MoodEntry | null>({
    queryKey: ["/api/mood-entries", today],
  });

  const { data: todayMetrics } = useQuery<DailyMetrics | null>({
    queryKey: ["/api/metrics", today],
  });

  const generateNudgeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/nudges/generate");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/nudges"] });
    },
  });

  const isLoading = moodLoading || metricsLoading || nudgesLoading;

  const todayMoodValue = todayMood?.mood;
  const moodLabels = ["", "Very Low", "Low", "Okay", "Good", "Great"];
  const moodColors = [
    "",
    "text-red-500",
    "text-orange-500",
    "text-yellow-500",
    "text-emerald-500",
    "text-green-500",
  ];

  const activeNudges = nudges?.filter((n) => !n.dismissed) || [];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-md bg-primary">
              <Heart className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight" data-testid="text-app-title">
                MindPulse
              </h1>
              <p className="text-xs text-muted-foreground">
                {format(new Date(), "EEEE, MMMM d")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeNudges.length > 0 && (
              <Badge variant="secondary" data-testid="badge-nudge-count">
                <Sparkles className="w-3 h-3 mr-1" />
                {activeNudges.length} insight{activeNudges.length !== 1 ? "s" : ""}
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => generateNudgeMutation.mutate()}
              disabled={generateNudgeMutation.isPending}
              data-testid="button-generate-insights"
            >
              <Brain className="w-4 h-4 mr-1.5" />
              {generateNudgeMutation.isPending ? "Analyzing..." : "Get AI Insights"}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {activeNudges.length > 0 && (
              <NudgePanel nudges={activeNudges} />
            )}

            <TodaySummary
              todayMood={todayMood}
              todayMetrics={todayMetrics}
              isLoading={isLoading}
            />

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList data-testid="tabs-main">
                <TabsTrigger value="overview" data-testid="tab-overview">
                  <TrendingUp className="w-4 h-4 mr-1.5" />
                  Trends
                </TabsTrigger>
                <TabsTrigger value="mood" data-testid="tab-mood">
                  <Sun className="w-4 h-4 mr-1.5" />
                  Mood History
                </TabsTrigger>
                <TabsTrigger value="activity" data-testid="tab-activity">
                  <Activity className="w-4 h-4 mr-1.5" />
                  Activity
                </TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-4">
                <MetricsCharts
                  metrics={metrics || []}
                  moodEntries={moodEntries || []}
                  isLoading={isLoading}
                  view="overview"
                />
              </TabsContent>

              <TabsContent value="mood" className="mt-4">
                <MetricsCharts
                  metrics={metrics || []}
                  moodEntries={moodEntries || []}
                  isLoading={isLoading}
                  view="mood"
                />
              </TabsContent>

              <TabsContent value="activity" className="mt-4">
                <MetricsCharts
                  metrics={metrics || []}
                  moodEntries={moodEntries || []}
                  isLoading={isLoading}
                  view="activity"
                />
              </TabsContent>
            </Tabs>

            <WeeklyOverview
              metrics={metrics || []}
              moodEntries={moodEntries || []}
              isLoading={isLoading}
            />
          </div>

          <div className="space-y-6">
            <MoodLogger existingEntry={todayMood} />

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Quick Daily Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : (
                  <>
                    <QuickStat
                      icon={<Smartphone className="w-4 h-4" />}
                      label="Screen Exposure"
                      value={todayMetrics ? `${Math.round(todayMetrics.screenTimeMinutes / 60)}h ${todayMetrics.screenTimeMinutes % 60}m` : "No data"}
                      subtext={todayMetrics && todayMetrics.screenTimeMinutes > 360 ? "Mostly on screens" : todayMetrics && todayMetrics.screenTimeMinutes > 300 ? "Moderate use" : "Good balance"}
                      status={todayMetrics && todayMetrics.screenTimeMinutes > 300 ? "warning" : "good"}
                    />
                    <QuickStat
                      icon={<Footprints className="w-4 h-4" />}
                      label="Getting Outside"
                      value={todayMetrics ? todayMetrics.steps.toLocaleString() : "No data"}
                      subtext={todayMetrics && todayMetrics.steps >= 8000 ? "Active day" : todayMetrics && todayMetrics.steps < 3000 ? "Stayed in today" : "Some movement"}
                      status={todayMetrics && todayMetrics.steps >= 6000 ? "good" : "warning"}
                    />
                    <QuickStat
                      icon={<Dumbbell className="w-4 h-4" />}
                      label="Body Movement"
                      value={todayMetrics ? `${todayMetrics.workoutMinutes}m` : "No data"}
                      subtext={todayMetrics && todayMetrics.workoutMinutes >= 30 ? "Great session" : todayMetrics && todayMetrics.workoutMinutes === 0 ? "No exercise" : "Light activity"}
                      status={todayMetrics && todayMetrics.workoutMinutes >= 20 ? "good" : "warning"}
                    />
                    <QuickStat
                      icon={<Moon className="w-4 h-4" />}
                      label="Rest Quality"
                      value={todayMetrics ? `${todayMetrics.sleepHours}h` : "No data"}
                      subtext={todayMetrics && Number(todayMetrics.sleepHours) >= 7 ? "Well rested" : todayMetrics && Number(todayMetrics.sleepHours) < 6 ? "Body needs rest" : "A little short"}
                      status={todayMetrics && Number(todayMetrics.sleepHours) >= 7 ? "good" : "warning"}
                    />
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Chatbot />
    </div>
  );
}

function QuickStat({
  icon,
  label,
  value,
  subtext,
  status,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext: string;
  status: "good" | "warning";
}) {
  return (
    <div
      className="flex items-center gap-3 p-3 rounded-md bg-accent/50"
      data-testid={`stat-${label.toLowerCase().replace(" ", "-")}`}
    >
      <div
        className={`flex items-center justify-center w-8 h-8 rounded-md ${
          status === "good"
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
        }`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-semibold">{value}</p>
      </div>
      <Badge
        variant="secondary"
        className={`text-xs shrink-0 ${
          status === "good"
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
        }`}
      >
        {subtext}
      </Badge>
    </div>
  );
}
