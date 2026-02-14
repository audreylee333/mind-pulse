import { Link, useLocation } from "wouter";
import { TrendingUp, MessageSquare, User, LogOut, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function TopNav() {
  const [location, setLocation] = useLocation();

  const isActive = (href: string) => {
    return location === href || location.startsWith(href + "/");
  };

  const handleChatClick = () => {
    if (location !== "/dashboard") {
      setLocation("/dashboard");
      setTimeout(() => {
        const chatButton = document.querySelector('[data-testid="button-open-chat"]') as HTMLButtonElement;
        if (chatButton) chatButton.click();
      }, 500);
    } else {
      const chatButton = document.querySelector('[data-testid="button-open-chat"]') as HTMLButtonElement;
      if (chatButton) chatButton.click();
    }
  };

  const navLinks = [
    { label: "My Trends", href: "/dashboard", icon: TrendingUp },
    { label: "Journal", href: "/journal", icon: Activity },
    { label: "Account", href: "/account", icon: User },
  ];

  return (
    <header
      className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm"
      data-testid="top-nav"
    >
      <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-4 flex-wrap">
        <Link href="/dashboard" data-testid="link-logo">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary text-primary-foreground font-bold text-sm">
              S
            </div>
            <span className="font-bold text-base" data-testid="text-logo">MindPulse</span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 flex-wrap" data-testid="nav-tabs">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link key={item.label} href={item.href}>
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    active
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover-elevate"
                  }`}
                  data-testid={`nav-${item.label.toLowerCase().replace(" ", "-")}`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </div>
              </Link>
            );
          })}
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full text-muted-foreground font-medium"
            onClick={handleChatClick}
            data-testid="nav-chat"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline ml-1.5">Chat</span>
          </Button>
        </nav>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground hidden sm:inline" data-testid="text-user-name">Audrey L.</span>
          <Avatar className="w-8 h-8">
            <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium" data-testid="avatar-user">A</AvatarFallback>
          </Avatar>
          <Button
            size="icon"
            variant="ghost"
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
