"use client";
import { Printer } from "lucide-react";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button
      onClick={() => window.print()}
      className="fixed bottom-8 right-8 flex items-center gap-2 bg-black text-white px-6 py-3 rounded-full shadow-xl hover:bg-neutral-800 transition-colors print:hidden font-medium"
    >
      <Printer className="size-5" />
      {label}
    </button>
  );
}
