"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, Save, Mail, MessageSquare, Smartphone } from "lucide-react";
import { updateNotificationSettings } from "@/lib/actions/settings";

interface NotifToggleProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function NotifToggle({ id, label, description, checked, onChange }: NotifToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b border-border/50 last:border-0">
      <div>
        <p className="font-medium text-sm">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none ${checked ? "bg-primary" : "bg-muted"}`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
      <input type="hidden" name={id} value={checked ? "1" : "0"} />
    </div>
  );
}

const DEFAULT_PREFS: Record<string, boolean> = {
  email_fee_due: true,
  email_attendance: true,
  email_exam_results: true,
  email_announcements: true,
  email_leave_approval: true,
  sms_fee_overdue: true,
  sms_attendance_absent: false,
  sms_exam_schedule: false,
  inapp_alerts: true,
};

export function NotificationsForm({ initialPrefs }: { initialPrefs?: Record<string, boolean> }) {
  const [prefs, setPrefs] = useState<Record<string, boolean>>({ ...DEFAULT_PREFS, ...initialPrefs });
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (key: string) => (val: boolean) => setPrefs((prev) => ({ ...prev, [key]: val }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await updateNotificationSettings(prefs);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="size-5 text-blue-500" /> Email Notifications
          </CardTitle>
          <CardDescription>Choose which emails are sent to staff and parents.</CardDescription>
        </CardHeader>
        <CardContent>
          <NotifToggle id="email_fee_due" label="Fee Due Reminders" description="Sent to parents 7 days before and on the due date." checked={!!prefs.email_fee_due} onChange={toggle("email_fee_due")} />
          <NotifToggle id="email_attendance" label="Daily Attendance Summary" description="Daily digest emailed to class teachers." checked={!!prefs.email_attendance} onChange={toggle("email_attendance")} />
          <NotifToggle id="email_exam_results" label="Exam Results Published" description="Notify parents when exam results are available." checked={!!prefs.email_exam_results} onChange={toggle("email_exam_results")} />
          <NotifToggle id="email_announcements" label="Announcements" description="Broadcast school-wide announcements via email." checked={!!prefs.email_announcements} onChange={toggle("email_announcements")} />
          <NotifToggle id="email_leave_approval" label="Leave Request Status" description="Notify staff when their leave request is approved or rejected." checked={!!prefs.email_leave_approval} onChange={toggle("email_leave_approval")} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="size-5 text-green-500" /> SMS Notifications
          </CardTitle>
          <CardDescription>SMS alerts for critical events (requires SMS gateway integration).</CardDescription>
        </CardHeader>
        <CardContent>
          <NotifToggle id="sms_fee_overdue" label="Fee Overdue Alert" description="Alert parents when a fee becomes overdue." checked={!!prefs.sms_fee_overdue} onChange={toggle("sms_fee_overdue")} />
          <NotifToggle id="sms_attendance_absent" label="Absent Day Alert" description="SMS parent if student is marked absent." checked={!!prefs.sms_attendance_absent} onChange={toggle("sms_attendance_absent")} />
          <NotifToggle id="sms_exam_schedule" label="Exam Schedule Reminder" description="Remind parents of upcoming exams 2 days before." checked={!!prefs.sms_exam_schedule} onChange={toggle("sms_exam_schedule")} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="size-5 text-orange-500" /> In-App Notifications
          </CardTitle>
          <CardDescription>Push notifications inside the dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <NotifToggle id="inapp_alerts" label="Workflow & System Alerts" description="Show real-time alerts in the dashboard notification bell." checked={!!prefs.inapp_alerts} onChange={toggle("inapp_alerts")} />
        </CardContent>
      </Card>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending} className="gap-2">
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {isPending ? "Saving..." : "Save Preferences"}
        </Button>
        {saved ? <span className="text-sm text-emerald-600 font-medium">Preferences saved!</span> : null}
      </div>
    </form>
  );
}
