"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateEnquiryStage } from "@/lib/actions/admissions";
import { ENQUIRY_STAGES } from "@/lib/constants/admissions";
import type { Enquiry } from "@/types/database";

export function StageMover({ enquiryId, currentStatus }: { enquiryId: string; currentStatus: Enquiry["status"] }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="flex flex-col items-end gap-0.5">
      <Select
        value={currentStatus}
        disabled={isPending}
        onValueChange={(status) => {
          setError(null);
          startTransition(async () => {
            const res = await updateEnquiryStage(enquiryId, status as Enquiry["status"]);
            if (res?.error) {
              setError(res.error);
            } else {
              router.refresh();
            }
          });
        }}
      >
        <SelectTrigger className="h-7 w-auto border-none bg-transparent px-1 text-[11px] shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ENQUIRY_STAGES.map((s) => (
            <SelectItem key={s.status} value={s.status} className="text-xs">
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? <span className="text-[10px] text-destructive">{error}</span> : null}
    </div>
  );
}
