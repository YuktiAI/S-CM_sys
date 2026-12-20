"use client";

import { useState } from "react";
import { Sparkles, X, MessageSquare, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import dynamic from "next/dynamic";

// The chat panel (markdown renderer and all) is only downloaded once the
// user opens the copilot, instead of on every dashboard page (audit P8).
const AiChatPanel = dynamic(() => import("@/components/ai/ai-chat-panel").then((m) => m.AiChatPanel), {
  ssr: false,
  loading: () => <div className="flex-1 p-6 text-sm text-muted-foreground">Loading assistant…</div>,
});
import { cn } from "@/lib/utils";
import type { AppUser, Institution } from "@/types/database";

export function AiCopilotFab({ 
  user, 
  institution 
}: { 
  user: AppUser;
  institution: Institution;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <>
      {/* Floating Action Button */}
      <Button
        onClick={() => {
          setIsOpen(true);
          setHasOpened(true);
        }}
        className={cn(
          "fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-xl transition-all duration-300 z-[100]",
          "bg-gradient-to-br from-violet-600 to-purple-700 hover:from-violet-500 hover:to-purple-600",
          isOpen ? "scale-0 opacity-0 pointer-events-none" : "scale-100 opacity-100"
        )}
      >
        <Sparkles className="size-6 text-white animate-pulse" />
      </Button>

      {/* Slide-over Copilot Panel */}
      <div 
        className={cn(
          "fixed bottom-6 right-6 z-[100] flex flex-col bg-background shadow-2xl rounded-2xl border overflow-hidden transition-all duration-300 origin-bottom-right",
          isOpen ? "scale-100 opacity-100 pointer-events-auto" : "scale-50 opacity-0 pointer-events-none",
          isExpanded ? "w-[800px] h-[85vh]" : "w-[400px] h-[600px] max-h-[80vh]"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-violet-600 to-purple-700 text-white shadow-sm shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5" />
            <div>
              <h3 className="font-semibold text-sm">EduOS Copilot</h3>
              <p className="text-[10px] opacity-80 uppercase tracking-wider">{user.role} Assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button 
              variant="ghost" 
              size="icon" 
              className="size-8 text-white hover:bg-white/20 rounded-full"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="size-8 text-white hover:bg-white/20 rounded-full"
              onClick={() => setIsOpen(false)}
            >
              <X className="size-5" />
            </Button>
          </div>
        </div>

        {/* Chat Interface */}
        <div className="flex-1 overflow-hidden relative bg-gray-50/50 flex flex-col">
          {hasOpened ? (
            <AiChatPanel institutionName={institution.name} userRole={user.role} userName={user.full_name} isFloating />
          ) : null}
        </div>
      </div>

      {/* Backdrop for expanded mode (optional) */}
      {isOpen && isExpanded && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[90] transition-opacity animate-in fade-in"
          onClick={() => setIsExpanded(false)}
        />
      )}
    </>
  );
}
