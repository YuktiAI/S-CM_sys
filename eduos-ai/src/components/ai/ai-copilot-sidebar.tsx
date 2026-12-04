"use client";

import { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Bot, User, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export function AiCopilotSidebar() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content: "Hello! I am EduOS Copilot. How can I assist you with your daily tasks today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage: Message = { id: Date.now().toString(), role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsTyping(true);

    // Mock AI response delay
    setTimeout(() => {
      const responses = [
        "I can certainly help you with that. The reports are available in the Analytics module.",
        "Based on recent attendance data, Class 10A has the highest absentee rate this week.",
        "I've optimized the schedule for next week. You can review it in the Timetable section.",
        "Would you like me to generate a summary report of the recent exams for the parent portal?",
        "Sure, I'll notify the relevant staff members right away."
      ];
      const randomResponse = responses[Math.floor(Math.random() * responses.length)];
      
      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), role: "assistant", content: randomResponse },
      ]);
      setIsTyping(false);
    }, 1500);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          size="icon"
          className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-xl transition-transform hover:scale-110 z-50 bg-indigo-600 hover:bg-indigo-700"
        >
          <Sparkles className="size-6 text-white" />
        </Button>
      </SheetTrigger>
      
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col border-l shadow-2xl">
        <SheetHeader className="p-4 border-b bg-muted/40 flex flex-row items-center justify-between">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <div className="bg-indigo-100 p-1.5 rounded-md">
              <Sparkles className="size-5 text-indigo-600" />
            </div>
            EduOS Copilot
          </SheetTitle>
        </SheetHeader>
        
        <ScrollArea className="flex-1 p-4 bg-slate-50/50" ref={scrollRef}>
          <div className="flex flex-col gap-4 pb-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 max-w-[85%]",
                  msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                )}
              >
                <div
                  className={cn(
                    "flex size-8 shrink-0 select-none items-center justify-center rounded-full border shadow-sm",
                    msg.role === "user" ? "bg-primary text-primary-foreground border-primary" : "bg-indigo-100 border-indigo-200 text-indigo-700"
                  )}
                >
                  {msg.role === "user" ? <User className="size-4" /> : <Bot className="size-4" />}
                </div>
                <div
                  className={cn(
                    "rounded-2xl px-4 py-2.5 text-sm shadow-sm",
                    msg.role === "user" ? "bg-primary text-primary-foreground rounded-tr-sm" : "bg-white border rounded-tl-sm text-foreground"
                  )}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            
            {isTyping && (
              <div className="flex gap-3 max-w-[85%] mr-auto">
                <div className="flex size-8 shrink-0 select-none items-center justify-center rounded-full border shadow-sm bg-indigo-100 border-indigo-200 text-indigo-700">
                  <Bot className="size-4" />
                </div>
                <div className="rounded-2xl px-4 py-3 bg-white border rounded-tl-sm flex items-center gap-1.5">
                  <span className="size-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="size-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="size-1.5 bg-indigo-400 rounded-full animate-bounce"></span>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        
        <div className="p-4 bg-background border-t">
          <form onSubmit={handleSend} className="flex w-full items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Copilot anything..."
              className="flex-1 rounded-full bg-muted/50 focus-visible:ring-indigo-500"
              autoFocus
            />
            <Button type="submit" size="icon" className="rounded-full shrink-0 bg-indigo-600 hover:bg-indigo-700" disabled={!input.trim() || isTyping}>
              <Send className="size-4" />
            </Button>
          </form>
          <div className="text-center mt-2">
            <p className="text-[10px] text-muted-foreground">AI can make mistakes. Consider verifying important information.</p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
