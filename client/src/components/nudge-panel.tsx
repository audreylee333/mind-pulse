import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { AiNudge } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  X,
  Footprints,
  Phone,
  Moon,
  Smartphone,
  Dumbbell,
  Heart,
  Coffee,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const categoryIcons: Record<string, React.ReactNode> = {
  movement: <Footprints className="w-4 h-4" />,
  social: <Phone className="w-4 h-4" />,
  sleep: <Moon className="w-4 h-4" />,
  screen: <Smartphone className="w-4 h-4" />,
  exercise: <Dumbbell className="w-4 h-4" />,
  wellness: <Heart className="w-4 h-4" />,
  mindfulness: <Coffee className="w-4 h-4" />,
  general: <Lightbulb className="w-4 h-4" />,
};

const categoryColors: Record<string, string> = {
  movement: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  social: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  sleep: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  screen: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  exercise: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  wellness: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  mindfulness: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
  general: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const INITIAL_COUNT = 2;

export function NudgePanel({ nudges }: { nudges: AiNudge[] }) {
  const [expanded, setExpanded] = useState(false);

  const dismissMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("PATCH", `/api/nudges/${id}/dismiss`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/nudges"] });
    },
  });

  if (nudges.length === 0) return null;

  const hasMore = nudges.length > INITIAL_COUNT;
  const visibleNudges = expanded ? nudges : nudges.slice(0, INITIAL_COUNT);
  const hiddenCount = nudges.length - INITIAL_COUNT;

  return (
    <div className="space-y-2" data-testid="nudge-panel">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-medium">AI Insights</h3>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleNudges.map((nudge) => {
          const cat = nudge.category.toLowerCase();
          const icon = categoryIcons[cat] || categoryIcons.general;
          const color = categoryColors[cat] || categoryColors.general;

          return (
            <Card key={nudge.id} className="relative group" data-testid={`nudge-card-${nudge.id}`}>
              <CardContent className="p-4 flex gap-3">
                <div
                  className={`flex items-center justify-center w-9 h-9 rounded-md shrink-0 ${color}`}
                >
                  {icon}
                </div>
                <div className="flex-1 min-w-0 pr-6">
                  <p className="text-sm leading-relaxed">{nudge.message}</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => dismissMutation.mutate(nudge.id)}
                  data-testid={`button-dismiss-nudge-${nudge.id}`}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {hasMore && (
        <div className="flex justify-center pt-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="text-muted-foreground font-medium"
            data-testid="button-toggle-insights"
          >
            {expanded ? (
              <>
                Show less
                <ChevronUp className="w-4 h-4 ml-1" />
              </>
            ) : (
              <>
                See all {nudges.length} insights
                <ChevronDown className="w-4 h-4 ml-1" />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
