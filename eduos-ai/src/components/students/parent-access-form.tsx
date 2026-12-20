"use client";

import { useState, useTransition } from "react";
import { updateStudentParentAuth } from "@/lib/actions/students";

/**
 * Creates (or resets) the parent's portal login for this student and shows
 * the one-time password once. Replaces the old 4-digit PIN form.
 */
export function ParentAccessForm({ studentId, defaultPhone }: { studentId: string; defaultPhone: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ login: string; password: string } | null>(null);

  return (
    <div className="space-y-4 max-w-lg">
      <form
        action={(formData) =>
          startTransition(async () => {
            setError(null);
            setIssued(null);
            const res = await updateStudentParentAuth(studentId, formData);
            if (res.error) setError(res.error);
            else if (res.login && res.temporaryPassword) setIssued({ login: res.login, password: res.temporaryPassword });
          })
        }
        className="flex items-end gap-4"
      >
        <div className="grid gap-2 flex-1">
          <label className="text-sm font-medium" htmlFor="parent-access-phone">Parent Phone Number</label>
          <input
            id="parent-access-phone"
            name="phone"
            defaultValue={defaultPhone}
            placeholder="e.g. 9876543210"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            required
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="h-10 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium disabled:opacity-60"
        >
          {pending ? "Saving…" : "Create / reset login"}
        </button>
      </form>
      {error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {issued ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <p className="font-medium">Share privately with the parent. Shown only once.</p>
          <p>Sign in on the Parents tab with phone number and this temporary password:</p>
          <p className="font-mono">{issued.password}</p>
        </div>
      ) : null}
    </div>
  );
}
