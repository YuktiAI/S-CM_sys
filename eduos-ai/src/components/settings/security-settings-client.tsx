"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Lock, Key, Plus, Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { updateSecuritySettings, regenerateInstitutionApiKey } from "@/lib/actions/settings";

export function SecuritySettingsClient({
  initialPolicies,
  initialMaskedKey,
}: {
  initialPolicies: { require_2fa: boolean; strict_password: boolean };
  initialMaskedKey: string;
}) {
  const [require2fa, setRequire2fa] = useState(initialPolicies.require_2fa);
  const [strictPassword, setStrictPassword] = useState(initialPolicies.strict_password);
  const [maskedKey, setMaskedKey] = useState(initialMaskedKey);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingPolicy, startPolicyTransition] = useTransition();
  const [pendingKey, startKeyTransition] = useTransition();

  function handleSavePolicies() {
    setError(null);
    startPolicyTransition(async () => {
      const res = await updateSecuritySettings({
        require_2fa: require2fa,
        strict_password: strictPassword,
      });
      if (res?.error) {
        setError(res.error);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    });
  }

  function handleRegenerateKey() {
    setError(null);
    startKeyTransition(async () => {
      const res = await regenerateInstitutionApiKey();
      if (res?.error) {
        setError(res.error);
        return;
      }
      if (res.maskedKey) setMaskedKey(res.maskedKey);
      if (res.apiKey) setRevealedKey(res.apiKey);
    });
  }

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="size-5" /> Authentication Policies
            </CardTitle>
            <CardDescription>Configure how users log into the system.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Require 2-Factor Authentication (Staff)</Label>
                <p className="text-sm text-muted-foreground">Force all staff members to use TOTP.</p>
              </div>
              <Switch checked={require2fa} onCheckedChange={setRequire2fa} />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Strict Password Complexity</Label>
                <p className="text-sm text-muted-foreground">Require symbols and numbers.</p>
              </div>
              <Switch checked={strictPassword} onCheckedChange={setStrictPassword} />
            </div>
            <div className="pt-4 border-t border-border flex items-center gap-3">
              <Button onClick={handleSavePolicies} disabled={pendingPolicy}>
                {pendingPolicy ? "Saving..." : "Save Policies"}
              </Button>
              {saved ? <span className="text-sm text-emerald-600 font-medium">Saved!</span> : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="size-5" /> API Keys
            </CardTitle>
            <CardDescription>Manage secret keys for custom integrations.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-md bg-muted/50 border border-border flex justify-between items-center gap-3">
              <div className="min-w-0">
                <p className="font-medium text-sm">Production Key</p>
                <p className="text-xs font-mono text-muted-foreground mt-1 truncate">
                  {revealedKey || maskedKey}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {revealedKey ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(revealedKey);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                  </Button>
                ) : null}
                <Button variant="outline" size="sm" onClick={handleRegenerateKey} disabled={pendingKey}>
                  {pendingKey ? "Rotating..." : "Regenerate"}
                </Button>
              </div>
            </div>
            {revealedKey ? (
              <p className="text-xs text-amber-600">
                Copy this key now — for security it will appear masked after you leave this page.
              </p>
            ) : null}
            <Button variant="secondary" className="w-full gap-2" onClick={handleRegenerateKey} disabled={pendingKey}>
              <Plus className="size-4" /> Generate New Key
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
