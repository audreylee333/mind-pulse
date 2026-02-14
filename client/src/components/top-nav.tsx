import { Link, useLocation } from "wouter";
import { TrendingUp, Activity, Users, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";

export function TopNav() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const isActive = (href: string) => {
    return location === href || location.startsWith(href + "/");
  };

  const navLinks = [
    { label: "My Trends", href: "/dashboard", icon: TrendingUp },
    { label: "Journal", href: "/journal", icon: Activity },
    { label: "Watchers", href: "/watchers", icon: Users },
  ];

  const displayName = user
    ? [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "User"
    : "User";

  const initials = user?.firstName
    ? user.firstName.charAt(0).toUpperCase()
    : displayName.charAt(0).toUpperCase();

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
        </nav>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground hidden sm:inline" data-testid="text-user-name">{displayName}</span>
          <Avatar className="w-8 h-8">
            {user?.profileImageUrl && (
              <AvatarImage src={user.profileImageUrl} alt={displayName} />
            )}
            <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium" data-testid="avatar-user">{initials}</AvatarFallback>
          </Avatar>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => { window.location.href = "/api/logout"; }}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
