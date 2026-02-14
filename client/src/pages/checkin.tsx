import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import type { MoodEntry } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Heart, ArrowRight, Sparkles, Frown, Meh, Smile, Zap } from "lucide-react";
import { format } from "date-fns";

const moodOptions = [
  { value: 1, label: "Rough", icon: Frown, color: "text-red-500", bg: "bg-red-500/10", ring: "ring-red-400" },
  { value: 2, label: "Low", icon: Frown, color: "text-orange-500", bg: "bg-orange-500/10", ring: "ring-orange-400" },
  { value: 3, label: "Okay", icon: Meh, color: "text-yellow-500", bg: "bg-yellow-500/10", ring: "ring-yellow-400" },
  { value: 4, label: "Good", icon: Smile, color: "text-emerald-500", bg: "bg-emerald-500/10", ring: "ring-emerald-400" },
  { value: 5, label: "Great", icon: Heart, color: "text-green-500", bg: "bg-green-500/10", ring: "ring-green-400" },
];

const energyOptions = [
  { value: 1, label: "Drained" },
  { value: 2, label: "Low" },
  { value: 3, label: "Moderate" },
  { value: 4, label: "Energized" },
  { value: 5, label: "Buzzing" },
];

export default function CheckIn() {
  const [, navigate] = useLocation();
  const [mood, setMood] = useState<number>(0);
  const [energy, setEnergy] = useState<number>(0);
  const [note, setNote] = useState("");
  const [step, setStep] = useState<"mood" | "energy" | "note">("mood");
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: existingEntry, isLoading } = useQuery<MoodEntry | null>({
    queryKey: ["/api/mood-entries", today],
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/mood-entries", {
        date: today,
        mood,
        energy,
        note: note || null,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mood-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mood-entries", today] });
      navigate("/dashboard");
    },
  });

  const skipToDashboard = () => navigate("/dashboard");

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary mx-auto animate-pulse">
          <Heart className="w-6 h-6 text-primary-foreground" />
        </div>
      </div>
    );
  }

  if (existingEntry) {
    const MoodIcon = moodOptions.find(m => m.value === existingEntry.mood)?.icon || Meh;
    const moodColor = moodOptions.find(m => m.value === existingEntry.mood)?.color || "";
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary mx-auto">
            <Heart className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold mb-2" data-testid="text-welcome-back">Welcome back</h1>
            <p className="text-muted-foreground text-sm">You already checked in today. Head to your dashboard to see your insights.</p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <div className={`flex items-center justify-center w-10 h-10 rounded-md bg-accent ${moodColor}`}>
              <MoodIcon className="w-5 h-5" />
            </div>
            <span className="text-sm font-medium">{moodOptions.find(m => m.value === existingEntry.mood)?.label}</span>
          </div>
          <Button className="w-full" onClick={skipToDashboard} data-testid="button-go-dashboard">
            Go to Dashboard
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-lg w-full space-y-8">
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary mx-auto">
            <Heart className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold" data-testid="text-checkin-title">
            {step === "mood" && "How are you feeling today?"}
            {step === "energy" && "How's your energy level?"}
            {step === "note" && "Anything on your mind?"}
          </h1>
          <p className="text-muted-foreground text-sm">
            {step === "mood" && "Pick the face that best matches your mood right now"}
            {step === "energy" && "Pick the level that describes your energy today"}
            {step === "note" && "Share a few words about your day, or skip ahead"}
          </p>
        </div>

        {step === "mood" && (
          <div className="space-y-6">
            <div className="flex justify-center gap-3" data-testid="mood-emoji-grid">
              {moodOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = mood === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => setMood(option.value)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-md transition-all ${
                      isSelected
                        ? `${option.bg} ring-2 ring-offset-2 ring-offset-background ${option.ring} scale-110`
                        : "hover-elevate"
                    }`}
                    data-testid={`button-emoji-mood-${option.value}`}
                  >
                    <Icon className={`w-8 h-8 ${isSelected ? option.color : "text-muted-foreground"}`} />
                    <span className={`text-xs font-medium ${isSelected ? option.color : "text-muted-foreground"}`}>
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                className="flex-1"
                onClick={skipToDashboard}
                data-testid="button-skip-checkin"
              >
                Skip for now
              </Button>
              <Button
                className="flex-1"
                disabled={!mood}
                onClick={() => setStep("energy")}
                data-testid="button-next-energy"
              >
                Next
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === "energy" && (
          <div className="space-y-6">
            <div className="grid grid-cols-5 gap-2" data-testid="energy-grid">
              {energyOptions.map((option) => {
                const isSelected = energy === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => setEnergy(option.value)}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-md transition-all ${
                      isSelected
                        ? "bg-primary text-primary-foreground scale-105"
                        : "bg-accent/50 text-muted-foreground hover-elevate"
                    }`}
                    data-testid={`button-energy-level-${option.value}`}
                  >
                    <Zap className={`w-4 h-4 ${isSelected ? "" : "opacity-50"}`} />
                    <span className="text-xs font-medium">{option.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-3">
              <Button variant="ghost" className="flex-1" onClick={() => setStep("mood")}>
                Back
              </Button>
              <Button
                className="flex-1"
                disabled={!energy}
                onClick={() => setStep("note")}
                data-testid="button-next-note"
              >
                Next
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === "note" && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-3 mb-2">
                  {(() => {
                    const opt = moodOptions.find(m => m.value === mood);
                    const Icon = opt?.icon || Meh;
                    return (
                      <div className={`flex items-center justify-center w-10 h-10 rounded-md ${opt?.bg || "bg-accent"}`}>
                        <Icon className={`w-5 h-5 ${opt?.color || ""}`} />
                      </div>
                    );
                  })()}
                  <div>
                    <p className="text-sm font-medium">{moodOptions.find(m => m.value === mood)?.label}</p>
                    <p className="text-xs text-muted-foreground">Energy: {energyOptions.find(e => e.value === energy)?.label}</p>
                  </div>
                </div>
                <Textarea
                  placeholder="How's your day going? What's on your mind? (optional)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="resize-none text-sm"
                  rows={3}
                  data-testid="input-checkin-note"
                />
              </CardContent>
            </Card>
            <div className="flex gap-3">
              <Button variant="ghost" className="flex-1" onClick={() => setStep("energy")}>
                Back
              </Button>
              <Button
                className="flex-1"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                data-testid="button-submit-checkin"
              >
                {saveMutation.isPending ? (
                  "Saving..."
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    See My Insights
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-center gap-2">
          {["mood", "energy", "note"].map((s) => (
            <div
              key={s}
              className={`w-2 h-2 rounded-full transition-colors ${
                s === step ? "bg-primary" : "bg-muted-foreground/20"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
