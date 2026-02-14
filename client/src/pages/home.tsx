import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Shield, Brain, Heart } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useEffect } from "react";

const features = [
  {
    title: "Early Detection",
    description: "We analyze subtle changes in sleep, screen time, and activity to flag potential declines before they escalate.",
    icon: Shield,
    iconBg: "bg-blue-50 dark:bg-blue-950",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "AI Sentiment Analysis",
    description: "Your journal entries are privately analyzed to track emotional trends and speech patterns over time.",
    icon: Brain,
    iconBg: "bg-indigo-50 dark:bg-indigo-950",
    iconColor: "text-indigo-600 dark:text-indigo-400",
  },
  {
    title: "Wellness Companion",
    description: "A friendly AI companion that notices patterns and offers gentle, personalized suggestions.",
    icon: Heart,
    iconBg: "bg-green-50 dark:bg-green-950",
    iconColor: "text-green-600 dark:text-green-400",
  },
];

export default function Home() {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setLocation("/dashboard");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between gap-4 flex-wrap px-6 py-4 max-w-6xl mx-auto" data-testid="home-header">
        <div className="flex items-center gap-2" data-testid="home-logo">
          <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary text-primary-foreground font-bold text-sm">
            S
          </div>
          <span className="font-bold text-base">MindPulse</span>
        </div>
        <a href="/api/login">
          <Button variant="outline" className="rounded-full" data-testid="button-sign-in">
            Sign In
          </Button>
        </a>
      </header>

      <main className="max-w-6xl mx-auto px-6">
        <section className="py-16 md:py-24 text-center max-w-3xl mx-auto" data-testid="hero-section">
          <h1
            className="text-4xl sm:text-5xl md:text-6xl font-bold leading-tight mb-6"
            style={{ color: 'hsl(231, 70%, 45%)' }}
            data-testid="text-hero-headline"
          >
            Early detection for better mental health.
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed" data-testid="text-hero-subtitle">
            Track behavioral patterns like sleep, activity, and digital habits to catch early signs of decline before they become crises.
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <a href="/api/login">
              <Button size="lg" className="rounded-full px-8" data-testid="button-start-tracking">
                Start Tracking Free
              </Button>
            </a>
            <Button variant="ghost" size="lg" data-testid="button-learn-more">
              Learn How It Works
            </Button>
          </div>
        </section>

        <section className="pb-16 md:pb-24" data-testid="features-section">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="rounded-xl" data-testid={`card-feature-${feature.title.toLowerCase().replace(/ /g, "-")}`}>
                  <CardContent className="p-6">
                    <div className={`flex items-center justify-center w-10 h-10 rounded-lg ${feature.iconBg} ${feature.iconColor} mb-4`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2" data-testid={`text-feature-title-${feature.title.toLowerCase().replace(/ /g, "-")}`}>
                      {feature.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed" data-testid={`text-feature-desc-${feature.title.toLowerCase().replace(/ /g, "-")}`}>
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
