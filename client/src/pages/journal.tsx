import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { JournalEntry } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, BookOpen } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const sentimentColors: Record<string, string> = {
  THRIVING: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  POSITIVE: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  HOPEFUL: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400",
  NEUTRAL: "bg-muted text-muted-foreground",
  "COULD BE BETTER": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  STRUGGLING: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  DIFFICULT: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const sentimentLabels: Record<string, string> = {
  THRIVING: "Thriving",
  POSITIVE: "Positive",
  HOPEFUL: "Hopeful",
  NEUTRAL: "Neutral",
  "COULD BE BETTER": "Could Be Better",
  STRUGGLING: "Struggling",
  DIFFICULT: "Difficult",
};

export default function Journal() {
  const [content, setContent] = useState("");
  const { toast } = useToast();

  const { data: entries, isLoading } = useQuery<JournalEntry[]>({
    queryKey: ["/api/journal"],
  });

  const createMutation = useMutation({
    mutationFn: async (body: { content: string }) => {
      const res = await apiRequest("POST", "/api/journal", body);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/journal"] });
      setContent("");
      toast({ title: "Entry saved", description: "Your journal entry has been analyzed and saved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save journal entry.", variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    const trimmed = content.trim();
    if (!trimmed) return;
    createMutation.mutate({ content: trimmed });
  };

  return (
    <div>
      <main className="max-w-3xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold" data-testid="text-journal-title">Personal Journal</h1>
          <p className="text-sm text-muted-foreground mt-1" data-testid="text-journal-subtitle">
            Express your thoughts. Our AI analyzes sentiment patterns privately.
          </p>
        </div>

        <Card className="mb-8" data-testid="card-journal-input">
          <CardContent className="p-4">
            <Textarea
              placeholder="How are you feeling today? What's on your mind?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="resize-none border-0 text-base focus-visible:ring-0 min-h-[140px]"
              data-testid="input-journal-content"
            />
            <div className="flex justify-end mt-3 flex-wrap">
              <Button
                onClick={handleSubmit}
                disabled={!content.trim() || createMutation.isPending}
                data-testid="button-save-entry"
              >
                <Send className="w-4 h-4 mr-2" />
                {createMutation.isPending ? "Saving..." : "Save Entry"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <BookOpen className="w-5 h-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold" data-testid="text-recent-entries-heading">Recent Entries</h2>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-4 w-32 mb-3" />
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !entries?.length ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground" data-testid="text-no-entries">
                No journal entries yet. Write your first one above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => (
              <Card key={entry.id} data-testid={`card-journal-entry-${entry.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4 flex-wrap mb-3">
                    <p className="text-sm text-primary font-medium" data-testid={`text-entry-date-${entry.id}`}>
                      {format(new Date(entry.createdAt), "MMMM d, yyyy 'at' h:mm a")}
                    </p>
                    {entry.sentiment && (
                      <Badge
                        className={`text-xs font-medium no-default-hover-elevate no-default-active-elevate ${sentimentColors[entry.sentiment] || sentimentColors.NEUTRAL}`}
                        data-testid={`badge-sentiment-${entry.id}`}
                      >
                        {sentimentLabels[entry.sentiment] || entry.sentiment}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed" data-testid={`text-entry-content-${entry.id}`}>
                    {entry.content}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
