"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { Campus } from "@/types/database";

export function CampusFilter({ campuses, selectedCampusId }: { campuses: Campus[]; selectedCampusId?: string }) {
  const router = useRouter();

  if (campuses.length <= 1) return null;

  return (
    <div className="flex items-center gap-2">
      <Label className="text-xs text-muted-foreground">Campus</Label>
      <Select value={selectedCampusId} onValueChange={(v) => router.push(`/dashboard/setup?campusId=${v}#rooms`)}>
        <SelectTrigger className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {campuses.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
