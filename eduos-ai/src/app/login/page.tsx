import Link from "next/link";
import { ArrowRight, Mail, Phone } from "lucide-react";
import { signIn } from "@/lib/actions/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthShell>
      <div className="mb-5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
        <p className="mt-1 text-sm text-slate-500">Sign in to continue to your institution workspace.</p>
      </div>

      <Tabs defaultValue="staff" className="w-full">
        <TabsList className="mb-5 grid w-full grid-cols-2 rounded-xl bg-slate-100/90 p-1">
          <TabsTrigger value="staff" className="rounded-lg text-xs font-semibold">
            Staff &amp; Students
          </TabsTrigger>
          <TabsTrigger value="parent" className="rounded-lg text-xs font-semibold">
            Parents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="staff">
          <form action={signIn} className="flex flex-col gap-4">
            <input type="hidden" name="redirectTo" value={params.redirectTo || "/dashboard"} />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                Email address
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@institution.edu"
                  className="h-10 pl-9 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
                  Password
                </Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="password"
                name="password"
                placeholder="Enter your password"
                className="h-10 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                required
              />
            </div>

            {params.error && !params.error.includes("Phone") ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {params.error}
              </p>
            ) : null}

            <Button
              type="submit"
              className="mt-1 h-10 w-full rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 text-white shadow-md shadow-indigo-500/20 hover:opacity-95"
            >
              Sign In <ArrowRight className="ml-1 size-4" />
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="parent">
          <form
            action={async (formData) => {
              "use server";
              const phone = formData.get("phone");
              const pin = formData.get("pin");
              formData.set("email", `${phone}@parent.local`);
              formData.set("password", `${pin}000`);
              const { signIn: doSignIn } = await import("@/lib/actions/auth");
              return doSignIn(formData);
            }}
            className="flex flex-col gap-4"
          >
            <input type="hidden" name="redirectTo" value={params.redirectTo || "/dashboard"} />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="phone" className="text-xs font-semibold text-slate-700">
                Registered Phone Number
              </Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="9876543210"
                  className="h-10 pl-9 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pin" className="text-xs font-semibold text-slate-700">
                4-Digit PIN
              </Label>
              <PasswordInput
                id="pin"
                name="pin"
                placeholder="****"
                maxLength={4}
                className="h-10 rounded-xl border-slate-200 bg-slate-50/50 focus-visible:bg-white"
                required
              />
            </div>

            {params.error && params.error.includes("Phone") ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {params.error}
              </p>
            ) : null}

            <Button
              type="submit"
              className="mt-1 h-10 w-full rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 text-white shadow-md shadow-indigo-500/20 hover:opacity-95"
            >
              Access Parent Portal <ArrowRight className="ml-1 size-4" />
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-center text-xs text-slate-500">
        New institution?{" "}
        <Link href="/signup" className="font-semibold text-indigo-600 hover:text-indigo-500 hover:underline">
          Create workspace
        </Link>
      </p>
    </AuthShell>
  );
}
