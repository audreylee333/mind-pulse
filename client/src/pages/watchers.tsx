import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Watcher } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, X, Mail } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function Watchers() {
  const [email, setEmail] = useState("");
  const { toast } = useToast();

  const { data: watchersList, isLoading } = useQuery<Watcher[]>({
    queryKey: ["/api/watchers"],
  });

  const inviteMutation = useMutation({
    mutationFn: async (body: { email: string }) => {
      const res = await apiRequest("POST", "/api/watchers", body);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/watchers"] });
      setEmail("");
      toast({ title: "Invite sent", description: "Watcher has been invited successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send invite.", variant: "destructive" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/watchers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/watchers"] });
      toast({ title: "Removed", description: "Watcher has been removed." });
    },
  });

  const handleInvite = () => {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) return;
    inviteMutation.mutate({ email: trimmed });
  };

  return (
    <div>
      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
          <div>
            <h1 className="text-2xl font-bold mb-2" data-testid="text-watchers-title">Watcher Network</h1>
            <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-watchers-description">
              Watchers are trusted individuals who receive alerts when your behavioral trends show significant decline. They respect your privacy and only see what's necessary.
            </p>
          </div>

          <Card data-testid="card-invite-watcher">
            <CardContent className="p-5">
              <h2 className="text-base font-semibold mb-1" data-testid="text-invite-heading">Invite a Watcher</h2>
              <p className="text-xs text-muted-foreground mb-4">Enter email address to send an invite.</p>
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  type="email"
                  placeholder="partner@example.co"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleInvite()}
                  className="flex-1"
                  data-testid="input-watcher-email"
                />
                <Button
                  onClick={handleInvite}
                  disabled={!email.trim() || !email.includes("@") || inviteMutation.isPending}
                  data-testid="button-invite-watcher"
                >
                  {inviteMutation.isPending ? "Sending..." : "Invite"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <Users className="w-5 h-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold" data-testid="text-active-watchers-heading">Active Watchers</h2>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-5 w-48" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !watchersList?.length ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground" data-testid="text-no-watchers">
                No watchers yet. Invite someone you trust using the form above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {watchersList.map((w) => (
              <Card key={w.id} data-testid={`card-watcher-${w.id}`}>
                <CardContent className="p-4 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium" data-testid={`text-watcher-email-${w.id}`}>{w.email}</p>
                      <p className="text-xs text-muted-foreground">
                        Invited {format(new Date(w.createdAt), "MMM d, yyyy")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge
                      className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                        w.status === "active"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                      }`}
                      data-testid={`badge-watcher-status-${w.id}`}
                    >
                      {w.status === "active" ? "Active" : "Pending"}
                    </Badge>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeMutation.mutate(w.id)}
                      disabled={removeMutation.isPending}
                      data-testid={`button-remove-watcher-${w.id}`}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
