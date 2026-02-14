import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { LogOut, Bell, Moon } from "lucide-react";

export default function Account() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold" data-testid="text-account-title">Account</h1>
        <p className="text-muted-foreground text-sm mt-1" data-testid="text-account-subtitle">
          Manage your profile and preferences.
        </p>
      </div>

      <div className="space-y-6">
        <Card data-testid="card-profile">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Avatar className="w-14 h-14">
                <AvatarFallback className="text-lg bg-primary/10 text-primary font-medium" data-testid="avatar-user">A</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold" data-testid="text-display-name">Audrey L.</p>
                <p className="text-sm text-muted-foreground" data-testid="text-email">audrey@example.com</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="card-preferences">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <Moon className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium" data-testid="text-dark-mode-label">Dark Mode</p>
                  <p className="text-xs text-muted-foreground">Switch to dark theme</p>
                </div>
              </div>
              <Switch data-testid="switch-dark-mode" />
            </div>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <Bell className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium" data-testid="text-notifications-label">Notifications</p>
                  <p className="text-xs text-muted-foreground">Receive wellness reminders</p>
                </div>
              </div>
              <Switch defaultChecked data-testid="switch-notifications" />
            </div>
          </CardContent>
        </Card>

        <Button variant="outline" className="w-full" data-testid="button-sign-out">
          <LogOut className="w-4 h-4 mr-2" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
