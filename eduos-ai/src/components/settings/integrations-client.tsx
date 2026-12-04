"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Laptop, Webhook, Database, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { updateIntegrationSettings } from "@/lib/actions/settings";

const INTEGRATION_ITEMS = [
  { key: "sendgrid", name: "SendGrid Email", desc: "For bulk announcements and system alerts.", icon: Mail, defaultActive: true },
  { key: "twilio", name: "Twilio SMS", desc: "For urgent notifications and OTPs.", icon: Webhook, defaultActive: false },
  { key: "razorpay", name: "Razorpay Gateway", desc: "Accept fee payments online.", icon: Database, defaultActive: true },
  { key: "google_workspace", name: "Google Workspace", desc: "Sync SSO and calendar events.", icon: Laptop, defaultActive: false },
];

export function IntegrationsClient({ initialState }: { initialState?: Record<string, boolean> }) {
  const [state, setState] = useState<Record<string, boolean>>(() => {
    const base: Record<string, boolean> = {};
    INTEGRATION_ITEMS.forEach((item) => {
      base[item.key] = initialState?.[item.key] ?? item.defaultActive;
    });
    return base;
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleToggle(key: string, checked: boolean) {
    const next = { ...state, [key]: checked };
    setState(next);
    setError(null);
    startTransition(async () => {
      const res = await updateIntegrationSettings(next);
      if (res?.error) {
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {INTEGRATION_ITEMS.map((app) => {
          const active = !!state[app.key];
          return (
            <Card key={app.key} className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center gap-4 pb-2 space-y-0">
                <div className="p-3 rounded-xl bg-background shadow-sm border border-border/50">
                  <app.icon className="size-6 text-indigo-600" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-base">{app.name}</CardTitle>
                  <CardDescription className="text-xs mt-0.5">{app.desc}</CardDescription>
                </div>
                <div>
                  <Switch
                    checked={active}
                    disabled={pending}
                    onCheckedChange={(checked) => handleToggle(app.key, checked)}
                  />
                </div>
              </CardHeader>
              <CardContent className="pt-4 flex justify-between items-center border-t border-border/50 mt-2">
                <span className="text-xs font-medium px-2 py-1 bg-muted rounded-md text-muted-foreground">
                  {active ? "Connected" : "Not configured"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => handleToggle(app.key, !active)}
                >
                  {active ? "Disable" : "Enable"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
