"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createWorkflow } from "@/lib/actions/workflows";
import { TRIGGER_LABELS, ACTION_LABELS } from "@/lib/constants/workflows";
import type { Workflow, WorkflowAction } from "@/types/database";

const TRIGGER_FIELD_HINTS: Record<Workflow["trigger_event"], string> = {
  attendance_below_threshold: "e.g. field: attendance_pct, operator: lt, value: 75",
  fee_overdue: "e.g. field: due_amount, operator: gt, value: 10000",
  academic_risk_detected: "e.g. field: subjects_failed, operator: gte, value: 2",
  ai_insight_created: "e.g. field: severity, operator: eq, value: high",
};

type ConditionDraft = { field: string; operator: string; value: string };
type ActionDraft = { actionType: WorkflowAction["action_type"]; roleConfig: string };

export function NewWorkflowDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [triggerEvent, setTriggerEvent] = useState<Workflow["trigger_event"]>("attendance_below_threshold");
  const [conditions, setConditions] = useState<ConditionDraft[]>([]);
  const [actions, setActions] = useState<ActionDraft[]>([{ actionType: "notify_parent", roleConfig: "" }]);

  function resetAndClose() {
    setName("");
    setDescription("");
    setTriggerEvent("attendance_below_threshold");
    setConditions([]);
    setActions([{ actionType: "notify_parent", roleConfig: "" }]);
    setOpen(false);
  }

  function handleSubmit() {
    setError(null);
    startTransition(async () => {
      const result = await createWorkflow({
        name,
        description,
        triggerEvent,
        conditions: conditions.filter((c) => c.field && c.value),
        actions: actions.map((a) => ({
          actionType: a.actionType,
          config: a.actionType === "notify_staff_role" ? { role: a.roleConfig } : {},
        })),
      });
      if (result?.error) setError(result.error);
      else resetAndClose();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : resetAndClose())}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> New workflow
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New automation workflow</DialogTitle>
        </DialogHeader>

        <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto pr-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wf-name">Name</Label>
            <Input id="wf-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Low attendance alert" />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wf-desc">Description (optional)</Label>
            <Input id="wf-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>When (trigger)</Label>
            <Select value={triggerEvent} onValueChange={(v) => setTriggerEvent(v as Workflow["trigger_event"])}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(TRIGGER_LABELS) as Workflow["trigger_event"][]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {TRIGGER_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-border p-3">
            <div className="flex items-center justify-between">
              <Label>If (conditions — all must match, optional)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConditions((prev) => [...prev, { field: "", operator: "lt", value: "" }])}
              >
                <Plus className="size-3.5" /> Add condition
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{TRIGGER_FIELD_HINTS[triggerEvent]}</p>
            {conditions.map((cond, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input
                  placeholder="field"
                  value={cond.field}
                  onChange={(e) =>
                    setConditions((prev) => prev.map((c, i) => (i === idx ? { ...c, field: e.target.value } : c)))
                  }
                  className="flex-1"
                />
                <Select
                  value={cond.operator}
                  onValueChange={(v) => setConditions((prev) => prev.map((c, i) => (i === idx ? { ...c, operator: v } : c)))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["eq", "neq", "lt", "lte", "gt", "gte"].map((op) => (
                      <SelectItem key={op} value={op}>
                        {op}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  placeholder="value"
                  value={cond.value}
                  onChange={(e) =>
                    setConditions((prev) => prev.map((c, i) => (i === idx ? { ...c, value: e.target.value } : c)))
                  }
                  className="w-24"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-border p-3">
            <div className="flex items-center justify-between">
              <Label>Then (actions, in order)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActions((prev) => [...prev, { actionType: "notify_parent", roleConfig: "" }])}
              >
                <Plus className="size-3.5" /> Add action
              </Button>
            </div>
            {actions.map((action, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Select
                  value={action.actionType}
                  onValueChange={(v) =>
                    setActions((prev) =>
                      prev.map((a, i) => (i === idx ? { ...a, actionType: v as WorkflowAction["action_type"] } : a))
                    )
                  }
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ACTION_LABELS) as WorkflowAction["action_type"][]).map((key) => (
                      <SelectItem key={key} value={key}>
                        {ACTION_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {action.actionType === "notify_staff_role" ? (
                  <Input
                    placeholder="role, e.g. hod"
                    value={action.roleConfig}
                    onChange={(e) =>
                      setActions((prev) => prev.map((a, i) => (i === idx ? { ...a, roleConfig: e.target.value } : a)))
                    }
                    className="w-32"
                  />
                ) : null}
                {actions.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0"
                    onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <X className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={isPending || !name.trim()}>
            {isPending ? "Creating..." : "Create workflow"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
