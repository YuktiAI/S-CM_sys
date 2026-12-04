"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, Save, Building2, Globe, Phone, MapPin, Mail } from "lucide-react";
import { updateInstitutionProfile } from "@/lib/actions/settings";

interface InstitutionData {
  id: string;
  name: string;
  website: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  branding: { logo?: string; primary_color?: string; tagline?: string } | null;
}

export function InstitutionProfileForm({ institution }: { institution: InstitutionData }) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function handleSubmit(formData: FormData) {
    setMessage(null);
    startTransition(async () => {
      const result = await updateInstitutionProfile(formData);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        setMessage({ type: "success", text: "Institution profile updated successfully!" });
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-purple-500" />
            Basic Information
          </CardTitle>
          <CardDescription>Update your institution's name and contact details.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2 flex flex-col gap-2">
            <Label htmlFor="name">Institution Name <span className="text-destructive">*</span></Label>
            <Input id="name" name="name" defaultValue={institution.name} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="email"><Mail className="inline size-3.5 mr-1" />Email Address</Label>
            <Input id="email" name="email" type="email" defaultValue={institution.email || ""} placeholder="school@example.com" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="phone"><Phone className="inline size-3.5 mr-1" />Phone Number</Label>
            <Input id="phone" name="phone" type="tel" defaultValue={institution.phone || ""} placeholder="+91 98765 43210" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="website"><Globe className="inline size-3.5 mr-1" />Website</Label>
            <Input id="website" name="website" defaultValue={institution.website || ""} placeholder="https://yourschool.edu.in" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="address"><MapPin className="inline size-3.5 mr-1" />Address</Label>
            <Input id="address" name="address" defaultValue={institution.address || ""} placeholder="123 Main St, City" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Branding</CardTitle>
          <CardDescription>Customize how your institution appears in the system.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="tagline">Tagline / Motto</Label>
            <Input id="tagline" name="tagline" defaultValue={institution.branding?.tagline || ""} placeholder="e.g. Excellence in Education" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="primary_color">Primary Brand Color</Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                id="primary_color"
                name="primary_color"
                defaultValue={institution.branding?.primary_color || "#6366f1"}
                className="h-10 w-16 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
              />
              <Input
                name="primary_color_hex"
                defaultValue={institution.branding?.primary_color || "#6366f1"}
                placeholder="#6366f1"
                className="font-mono"
                readOnly
              />
            </div>
          </div>
          <div className="md:col-span-2 flex flex-col gap-2">
            <Label htmlFor="logo_url">Logo URL</Label>
            <Input id="logo_url" name="logo_url" defaultValue={institution.branding?.logo || ""} placeholder="https://..." />
            <p className="text-xs text-muted-foreground">Paste a direct link to your institution logo image.</p>
          </div>
        </CardContent>
      </Card>

      {message && (
        <div className={`rounded-md border px-4 py-3 text-sm ${message.type === "success" ? "border-green-200 bg-green-50 text-green-800" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
          {message.text}
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending} className="gap-2 min-w-[140px]">
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {isPending ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
