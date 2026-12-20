import { ArrowRight } from "lucide-react";
import { changePassword } from "@/lib/actions/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default async function ChangePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthShell>
      <div className="mb-5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Set a new password</h2>
        <p className="mt-1 text-sm text-slate-500">
          For your security, choose your own password before continuing.
        </p>
      </div>
      <form action={changePassword} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-slate-700">New password</Label>
          <PasswordInput id="password" name="password" minLength={8} required className="h-10 rounded-xl" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirm" className="text-xs font-semibold text-slate-700">Confirm new password</Label>
          <PasswordInput id="confirm" name="confirm" minLength={8} required className="h-10 rounded-xl" />
        </div>
        <p className="text-[11px] text-slate-500">At least 8 characters, with letters and numbers.</p>
        {params.error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{params.error}</p>
        ) : null}
        <Button type="submit" className="mt-1 h-10 w-full rounded-xl">
          Save password <ArrowRight className="ml-1 size-4" />
        </Button>
      </form>
    </AuthShell>
  );
}
