"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setCurrentAcademicYear } from "@/lib/actions/setup";

export function SetCurrentYearButton({ academicYearId }: { academicYearId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={() => startTransition(async () => { await setCurrentAcademicYear(academicYearId); })}
    >
      Set as current
    </Button>
  );
}
