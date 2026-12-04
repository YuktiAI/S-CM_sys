"use client";

import { useTransition } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { updateLeaveStatus } from "@/lib/actions/hr";

export function LeaveActionButtons({ leaveRequestId }: { leaveRequestId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex gap-1.5">
      <Button
        size="icon"
        variant="outline"
        className="size-7"
        disabled={isPending}
        onClick={() => startTransition(async () => { await updateLeaveStatus(leaveRequestId, "approved"); })}
      >
        <Check className="size-3.5" />
      </Button>
      <Button
        size="icon"
        variant="outline"
        className="size-7"
        disabled={isPending}
        onClick={() => startTransition(async () => { await updateLeaveStatus(leaveRequestId, "rejected"); })}
      >
        <X className="size-3.5" />
      </Button>
    </div>
  );
}
