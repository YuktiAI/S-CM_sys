"use client";

import { useState, useTransition } from "react";
import { promoteStudents } from "@/lib/actions/students";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import type { AcademicYear, ClassRow } from "@/types/database";

export function PromotionForm({ 
  academicYears, 
  classes 
}: { 
  academicYears: AcademicYear[]; 
  classes: ClassRow[];
}) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ success?: boolean; error?: string; count?: number } | null>(null);

  const [sourceYear, setSourceYear] = useState<string>("");
  const [sourceClass, setSourceClass] = useState<string>("");
  
  const [targetYear, setTargetYear] = useState<string>("");
  const [targetClass, setTargetClass] = useState<string>("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceYear || !sourceClass || !targetYear || !targetClass) return;

    if (sourceYear === targetYear) {
      setResult({ error: "Source and Target academic years cannot be the same." });
      return;
    }

    setResult(null);
    startTransition(async () => {
      const res = await promoteStudents(sourceYear, sourceClass, targetYear, targetClass);
      setResult(res);
    });
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          
          <div className="space-y-4 p-4 border border-border rounded-lg bg-background">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-xs">1</span>
              Source (Current)
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Academic Year</Label>
                <Select value={sourceYear} onValueChange={setSourceYear} required>
                  <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                  <SelectContent>
                    {academicYears.map(y => (
                      <SelectItem key={y.id} value={y.id}>{y.name} {y.is_current ? "(Current)" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Class</Label>
                <Select value={sourceClass} onValueChange={setSourceClass} required>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex justify-center -my-3 relative z-10">
            <div className="bg-background p-1 rounded-full border border-border shadow-sm text-muted-foreground">
              <ArrowRight className="h-5 w-5" />
            </div>
          </div>

          <div className="space-y-4 p-4 border border-border rounded-lg bg-primary/5">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-xs">2</span>
              Target (Next)
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Academic Year</Label>
                <Select value={targetYear} onValueChange={setTargetYear} required>
                  <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                  <SelectContent>
                    {academicYears.map(y => (
                      <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Class</Label>
                <Select value={targetClass} onValueChange={setTargetClass} required>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {result && (
            <div className={`p-4 rounded-md text-sm flex items-start gap-3 ${result.error ? "bg-destructive/10 text-destructive border border-destructive/20" : "bg-success/10 text-success-foreground border border-success/20"}`}>
              {result.error ? <AlertCircle className="h-5 w-5 shrink-0" /> : <CheckCircle2 className="h-5 w-5 shrink-0" />}
              <div>
                <p className="font-semibold">{result.error ? "Promotion Failed" : "Promotion Successful"}</p>
                <p className="mt-1 opacity-90">
                  {result.error || `Successfully promoted ${result.count} students to the new class and academic year.`}
                </p>
              </div>
            </div>
          )}

          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</> : "Promote Students"}
          </Button>

        </form>
      </CardContent>
    </Card>
  );
}
