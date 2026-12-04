"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2, Sparkles, Receipt, GraduationCap, Bus } from "lucide-react";
import { createInvoice } from "@/lib/actions/fees";
import { useRouter } from "next/navigation";

const TEMPLATES = [
  { id: "admission", name: "Admission Fee", amount: 15000, icon: Sparkles, color: "text-emerald-600", bg: "bg-emerald-100" },
  { id: "tuition", name: "Term Tuition", amount: 25000, icon: GraduationCap, color: "text-blue-600", bg: "bg-blue-100" },
  { id: "transport", name: "Transport Fee", amount: 8000, icon: Bus, color: "text-amber-600", bg: "bg-amber-100" },
];

export function NewInvoiceDialog({ students }: { students: { id: string; first_name: string; last_name: string | null; student_number: string }[] }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  const handleTemplateSelect = (template: typeof TEMPLATES[0]) => {
    setDescription(template.name);
    setAmount(template.amount.toString());
  };

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await createInvoice(formData);
      if (result?.error) {
        setError(result.error);
      } else {
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button className="gap-2 bg-slate-800 hover:bg-slate-900 shadow-md">
          <Plus className="size-4" />
          Create Invoice
        </Button>
      </SheetTrigger>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle className="text-xl flex items-center gap-2">
            <Receipt className="size-5 text-blue-600" /> New Invoice
          </SheetTitle>
          <SheetDescription>
            Generate a new fee invoice for a student. Select a quick template or enter details manually.
          </SheetDescription>
        </SheetHeader>

        <form action={handleSubmit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Label className="text-slate-700">Quick Templates</Label>
            <div className="grid grid-cols-3 gap-3">
              {TEMPLATES.map(t => {
                const Icon = t.icon;
                return (
                  <div
                    key={t.id}
                    onClick={() => handleTemplateSelect(t)}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 cursor-pointer hover:border-${t.color.split("-")[1]}-300 hover:shadow-sm transition-all text-center bg-slate-50`}
                  >
                    <div className={`p-2 rounded-full ${t.bg} mb-2`}>
                      <Icon className={`size-4 ${t.color}`} />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 leading-tight">{t.name}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Label htmlFor="student_id" className="text-slate-700">Student <span className="text-destructive">*</span></Label>
            <Select name="student_id" required>
              <SelectTrigger className="bg-slate-50/50">
                <SelectValue placeholder="Select a student..." />
              </SelectTrigger>
              <SelectContent>
                {students.map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.first_name} {s.last_name} ({s.student_number})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3">
            <Label htmlFor="description" className="text-slate-700">Fee Description <span className="text-destructive">*</span></Label>
            <Input 
              id="description" 
              name="description" 
              placeholder="e.g. Term 1 Tuition Fee" 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-slate-50/50"
              required 
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-3">
              <Label htmlFor="total_amount" className="text-slate-700">Amount (₹) <span className="text-destructive">*</span></Label>
              <Input 
                id="total_amount" 
                name="total_amount" 
                type="number" 
                min="1" 
                step="0.01" 
                placeholder="15000" 
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="bg-slate-50/50 font-medium"
                required 
              />
            </div>
            <div className="flex flex-col gap-3">
              <Label htmlFor="due_date" className="text-slate-700">Due Date <span className="text-destructive">*</span></Label>
              <Input id="due_date" name="due_date" type="date" required className="bg-slate-50/50" defaultValue={new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]} />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-md border border-destructive/20">
              {error}
            </div>
          )}

          <SheetFooter className="mt-4 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="w-full sm:w-auto">Cancel</Button>
            <Button type="submit" disabled={isPending} className="w-full sm:w-auto gap-2 bg-blue-600 hover:bg-blue-700">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {isPending ? "Generating..." : "Generate Invoice"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
