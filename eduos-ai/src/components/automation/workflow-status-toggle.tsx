"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setWorkflowStatus } from "@/lib/actions/workflows";
import type { Workflow } from "@/types/database";

export function WorkflowStatusToggle({ workflowId, status }: { workflowId: string; status: Workflow["status"] }) {
  const [isPending, startTransition] = useTransition();
  const nextStatus = status === "active" ? "paused" : "active";

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={() => startTransition(async () => { await setWorkflowStatus(workflowId, nextStatus); })}
    >
      {status === "active" ? "Pause" : "Activate"}
    </Button>
  );
}
