import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { MoodEntry } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { Smile, Frown, Meh, Heart, Zap, Check } from "lucide-react";

const moodOptions = [
  { value: 1, label: "Very Low", icon: Frown, color: "text-red-500", bg: "bg-red-500/10" },
  { value: 2, label: "Low", icon: Frown, color: "text-orange-500", bg: "bg-orange-500/10" },
  { value: 3, label: "Okay", icon: Meh, color: "text-yellow-500", bg: "bg-yellow-500/10" },
  { value: 4, label: "Good", icon: Smile, color: "text-emerald-500", bg: "bg-emerald-500/10" },
  { value: 5, label: "Great", icon: Heart, color: "text-green-500", bg: "bg-green-500/10" },
];

const energyOptions = [
  { value: 1, label: "Drained", color: "text-red-500" },
  { value: 2, label: "Low", color: "text-orange-500" },
  { value: 3, label: "Moderate", color: "text-yellow-500" },
  { value: 4, label: "Energized", color: "text-emerald-500" },
  { value: 5, label: "Buzzing", color: "text-green-500" },
];

export function MoodLogger({ existingEntry }: { existingEntry?: MoodEntry | null }) {
  const [mood, setMood] = useState<number>(0);
  const [energy, setEnergy] = useState<number>(0);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [savedEntry, setSavedEntry] = useState<MoodEntry | null>(null);
  const { toast } = useToast();
  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (existingEntry) {
      setSavedEntry(existingEntry);
      setMood(existingEntry.mood);
      setEnergy(existingEntry.energy);
      setNote(existingEntry.note || "");
    }
  }, [existingEntry]);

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
    onSuccess: (data: MoodEntry) => {
      setSavedEntry(data);
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["/api/mood-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mood-entries", today] });
      toast({
        title: "Mood logged",
        description: "Your daily check-in has been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Could not save your mood. Please try again.",
        variant: "destructive",
      });
    },
  });

  const displayEntry = savedEntry || existingEntry;

  if (displayEntry && !editing) {
    const MoodIcon = moodOptions.find((m) => m.value === displayEntry.mood)?.icon || Meh;
    const moodColor = moodOptions.find((m) => m.value === displayEntry.mood)?.color || "";
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-500" />
            Today's Check-in
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 mb-3">
            <div className={`flex items-center justify-center w-10 h-10 rounded-md bg-accent ${moodColor}`}>
              <MoodIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="font-medium text-sm" data-testid="text-mood-label">
                {moodOptions.find((m) => m.value === displayEntry.mood)?.label}
              </p>
              <p className="text-xs text-muted-foreground" data-testid="text-energy-label">
                Energy: {energyOptions.find((e) => e.value === displayEntry.energy)?.label}
              </p>
            </div>
          </div>
          {displayEntry.note && (
            <p className="text-sm text-muted-foreground italic" data-testid="text-mood-note">"{displayEntry.note}"</p>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full"
            onClick={() => setEditing(true)}
            data-testid="button-update-mood"
          >
            Update
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          How are you feeling today?
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground mb-2">Mood</p>
          <div className="grid grid-cols-5 gap-1.5">
            {moodOptions.map((option) => {
              const Icon = option.icon;
              const isSelected = mood === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => setMood(option.value)}
                  className={`flex flex-col items-center gap-1 p-2 rounded-md transition-colors ${
                    isSelected
                      ? `${option.bg} ring-2 ring-offset-1 ring-offset-background ring-current ${option.color}`
                      : "hover-elevate"
                  }`}
                  data-testid={`button-mood-${option.value}`}
                >
                  <Icon className={`w-5 h-5 ${isSelected ? option.color : "text-muted-foreground"}`} />
                  <span className={`text-[10px] font-medium ${isSelected ? option.color : "text-muted-foreground"}`}>
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs text-muted-foreground mb-2">Energy Level</p>
          <div className="flex gap-1.5">
            {energyOptions.map((option) => {
              const isSelected = energy === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => setEnergy(option.value)}
                  className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    isSelected
                      ? `bg-primary text-primary-foreground`
                      : "bg-accent/50 text-muted-foreground hover-elevate"
                  }`}
                  data-testid={`button-energy-${option.value}`}
                >
                  <Zap className={`w-3 h-3 ${isSelected ? "" : "opacity-50"}`} />
                  {option.value}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs text-muted-foreground mb-2">Notes (optional)</p>
          <Textarea
            placeholder="What's on your mind today?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="resize-none text-sm"
            rows={2}
            data-testid="input-mood-note"
          />
        </div>

        <div className="flex gap-2">
          {(editing || displayEntry) && (
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setEditing(false);
                if (displayEntry) {
                  setMood(displayEntry.mood);
                  setEnergy(displayEntry.energy);
                  setNote(displayEntry.note || "");
                }
              }}
              data-testid="button-cancel-mood"
            >
              Back
            </Button>
          )}
          <Button
            className="flex-1"
            disabled={!mood || !energy || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            data-testid="button-save-mood"
          >
            {saveMutation.isPending ? "Saving..." : "Log My Mood"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
