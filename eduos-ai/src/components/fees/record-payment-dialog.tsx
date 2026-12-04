"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { recordPayment } from "@/lib/actions/fees";
import { Banknote, CreditCard, Landmark, QrCode, CheckCircle2, Printer, Loader2 } from "lucide-react";
import { formatCurrencyINR, formatDate } from "@/lib/utils";
import { useRouter } from "next/navigation";

const PAYMENT_METHODS = [
  { id: "upi", name: "UPI / QR", icon: QrCode, color: "text-blue-600", bg: "bg-blue-100" },
  { id: "cash", name: "Cash", icon: Banknote, color: "text-emerald-600", bg: "bg-emerald-100" },
  { id: "card", name: "Card", icon: CreditCard, color: "text-violet-600", bg: "bg-violet-100" },
  { id: "bank_transfer", name: "Bank Transfer", icon: Landmark, color: "text-amber-600", bg: "bg-amber-100" },
];

export function RecordPaymentDialog({
  invoiceId,
  studentId,
  dueAmount,
}: {
  invoiceId: string;
  studentId: string;
  dueAmount: number;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState("upi");
  const [amount, setAmount] = useState(dueAmount.toString());
  
  const [showReceipt, setShowReceipt] = useState(false);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    
    const formData = new FormData();
    formData.append("invoiceId", invoiceId);
    formData.append("studentId", studentId);
    formData.append("amount", amount);
    formData.append("paymentMethod", method);

    startTransition(async () => {
      const result = await recordPayment(formData);
      if (result?.error) {
        setError(result.error);
      } else {
        // Show success receipt instead of closing
        setShowReceipt(true);
        router.refresh();
      }
    });
  }

  const handleClose = (open: boolean) => {
    setOpen(open);
    if (!open) {
      setTimeout(() => setShowReceipt(false), 300);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border-none shadow-none font-medium">
          Record Payment
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {!showReceipt ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">Collect Payment</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="flex flex-col gap-6 mt-2">
              
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Amount Due</p>
                  <p className="text-2xl font-bold text-slate-800">{formatCurrencyINR(dueAmount)}</p>
                </div>
                <div className="w-1/3">
                  <Label htmlFor="amount" className="text-xs text-slate-500 mb-1 block">Tendered (₹)</Label>
                  <Input 
                    id="amount" 
                    type="number" 
                    step="0.01" 
                    max={dueAmount} 
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required 
                    className="font-bold text-right text-lg border-slate-200"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Label className="text-slate-700">Payment Method</Label>
                <div className="grid grid-cols-2 gap-3">
                  {PAYMENT_METHODS.map(m => {
                    const Icon = m.icon;
                    const isActive = method === m.id;
                    return (
                      <div
                        key={m.id}
                        onClick={() => setMethod(m.id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                          isActive ? "border-blue-500 bg-blue-50/50 shadow-sm" : "border-slate-100 bg-white hover:border-slate-200"
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${isActive ? "bg-blue-500 text-white" : m.bg + " " + m.color}`}>
                          <Icon className="size-4" />
                        </div>
                        <span className={`text-sm font-medium ${isActive ? "text-blue-900" : "text-slate-700"}`}>
                          {m.name}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {error && <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">{error}</p>}
              
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => handleClose(false)} className="w-1/3">Cancel</Button>
                <Button type="submit" disabled={isPending} className="w-2/3 bg-emerald-600 hover:bg-emerald-700 gap-2 shadow-md shadow-emerald-200 text-white">
                  {isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  {isPending ? "Processing..." : "Confirm Payment"}
                </Button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center py-6 gap-6">
            <div className="size-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-2">
              <CheckCircle2 className="size-8" />
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-bold text-slate-800">Payment Successful!</h2>
              <p className="text-slate-500 mt-1">The invoice has been settled.</p>
            </div>

            <div className="w-full bg-slate-50 border border-slate-100 rounded-xl p-5 border-dashed relative">
              <div className="absolute -left-2 top-1/2 -translate-y-1/2 size-4 bg-white rounded-full border-r border-slate-100 border-dashed" />
              <div className="absolute -right-2 top-1/2 -translate-y-1/2 size-4 bg-white rounded-full border-l border-slate-100 border-dashed" />
              
              <div className="flex justify-between items-center mb-4 pb-4 border-b border-slate-200 border-dashed">
                <span className="text-slate-500 text-sm">Receipt No.</span>
                <span className="font-semibold text-slate-800">RCPT-{Math.floor(Math.random() * 100000)}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-slate-500 text-sm">Date</span>
                <span className="font-medium text-slate-800">{formatDate(new Date().toISOString())}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-slate-500 text-sm">Method</span>
                <span className="font-medium text-slate-800 capitalize">{method.replace("_", " ")}</span>
              </div>
              <div className="flex justify-between items-center mt-4 pt-4 border-t border-slate-200">
                <span className="font-medium text-slate-800">Amount Paid</span>
                <span className="text-xl font-bold text-emerald-600">{formatCurrencyINR(Number(amount))}</span>
              </div>
            </div>

            <div className="flex gap-3 w-full mt-2">
              <Button variant="outline" className="flex-1 gap-2 border-slate-200 text-slate-700" onClick={() => window.print()}>
                <Printer className="size-4" /> Print Receipt
              </Button>
              <Button className="flex-1 bg-slate-800 hover:bg-slate-900" onClick={() => handleClose(false)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
