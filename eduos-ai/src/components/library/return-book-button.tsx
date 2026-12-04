"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { returnBook } from "@/lib/actions/library";

export function ReturnBookButton({ issueId }: { issueId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={() => startTransition(async () => { await returnBook(issueId); })}
    >
      {isPending ? "Returning..." : "Mark returned"}
    </Button>
  );
}
