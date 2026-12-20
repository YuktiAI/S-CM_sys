"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Building2, Mail, User } from "lucide-react";
import { registerInstitution } from "@/lib/actions/onboarding";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function SignupPage() {
  const [institutionType, setInstitutionType] = useState("school");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("institutionType", institutionType);
    startTransition(async () => {
      const res = await registerInstitution(fd);
      if (res?.error) {
        setError(res.error);
      }
    });
  }

  return (
    <AuthShell>
      <div className="mb-5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Create institution</h2>
        <p className="mt-1 text-sm text-slate-500">Launch your school or college workspace in seconds.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* Honeypot: hidden from people, often filled by bots */}
        <input type="text" name="website_url" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="institutionName" className="text-xs font-semibold text-slate-700">
            Institution Name
          </Label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="institutionName"
              name="institutionName"
              placeholder="Oakridge International School"
              className="h-10 pl-9 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-semibold text-slate-700">Type</Label>
            <Select value={institutionType} onValueChange={setInstitutionType}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-slate-50/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="school">School</SelectItem>
                <SelectItem value="college">College</SelectItem>
                <SelectItem value="university_group">University</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="campusName" className="text-xs font-semibold text-slate-700">
              Primary Campus
            </Label>
            <Input
              id="campusName"
              name="campusName"
              defaultValue="Main Campus"
              className="h-10 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName" className="text-xs font-semibold text-slate-700">
            Owner Full Name
          </Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="fullName"
              name="fullName"
              placeholder="Dr. Ananya Sharma"
              className="h-10 pl-9 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
            Work Email
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="owner@institution.edu"
              className="h-10 pl-9 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
            Password
          </Label>
          <PasswordInput
            id="password"
            name="password"
            minLength={8}
            placeholder="At least 8 characters, letters and numbers"
            className="h-10 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
            required
          />
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="mt-1 h-10 w-full rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 text-white shadow-md shadow-indigo-500/20 hover:opacity-95"
        >
          {pending ? "Creating Workspace..." : "Create Account"}
          {!pending ? <ArrowRight className="ml-1 size-4" /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
