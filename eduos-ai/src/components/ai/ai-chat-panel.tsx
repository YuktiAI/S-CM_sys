"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { Send, Sparkles, Bot, User, Loader2, AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ChatMessage {
  role: "user" | "model";
  parts: { text: string }[];
}

interface QuickPrompt {
  label: string;
  text: string;
}

const QUICK_PROMPTS: QuickPrompt[] = [
  { label: "📊 Institution health", text: "Give me a summary of the institution's health today." },
  { label: "⚠️ At-risk students", text: "Which students are most at risk right now and why?" },
  { label: "💰 Fee collection", text: "Analyse our fee collection status and suggest follow-up actions." },
  { label: "📅 Attendance drop", text: "Is attendance trending down? What should I do?" },
  { label: "🎯 Priority actions", text: "What are the 3 most important things I should act on today?" },
  { label: "📋 Weekly report", text: "Generate a brief weekly summary I can share with the management committee." },
];

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  const text = msg.parts[0]?.text ?? "";

  return (
    <div className={cn("flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}>
      {/* Avatar */}
      <div className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        isUser ? "bg-primary text-primary-foreground" : "bg-gradient-to-br from-violet-500 to-purple-600 text-white"
      )}>
        {isUser ? <User className="size-4" /> : <Sparkles className="size-4" />}
      </div>

      {/* Bubble */}
      <div className={cn(
        "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
        isUser
          ? "bg-primary text-primary-foreground rounded-tr-sm"
          : "bg-muted text-foreground rounded-tl-sm prose prose-sm max-w-none dark:prose-invert prose-p:leading-relaxed prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-a:text-blue-600 prose-table:border-collapse prose-th:border prose-th:bg-muted prose-th:p-2 prose-td:border prose-td:p-2"
      )}>
        {isUser ? (
          <p className="whitespace-pre-wrap">{text}</p>
        ) : (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
        )}
      </div>
    </div>
  );
}

export function AiChatPanel({ 
  institutionName,
  userRole = "admin",
  userName = "User",
  isFloating = false
}: { 
  institutionName: string;
  userRole?: string;
  userName?: string;
  isFloating?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isPending]);

  const sendMessage = (text: string) => {
    if (!text.trim() || isPending) return;
    const userMsg: ChatMessage = { role: "user", parts: [{ text: text.trim() }] };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: newMessages, institutionName, userRole, userName }),
        });
        const data = await res.json() as { text?: string; error?: string };
        if (!res.ok || data.error) {
          setError(data.error ?? "Unknown error from AI");
          return;
        }
        setMessages((prev) => [...prev, { role: "model", parts: [{ text: data.text! }] }]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Network error");
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => { setMessages([]); setError(null); };

  return (
    <div className="flex h-[calc(100vh-11rem)] flex-col rounded-xl border border-border bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600">
            <Sparkles className="size-4 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">EduOS AI Copilot</h3>
            <p className="text-xs text-muted-foreground">Powered by Gemini 2.5 Flash · {institutionName}</p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={clearChat}>
            <RotateCcw className="size-3" /> Clear
          </Button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center gap-6 pt-8">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg">
              <Sparkles className="size-8 text-white" />
            </div>
            <div className="text-center">
              <h3 className="font-semibold text-lg">How can I help?</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Ask me anything about your institution — students, fees, attendance, or operations.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full max-w-md">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  onClick={() => sendMessage(qp.text)}
                  className="rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted transition-colors"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((msg, i) => (
              <MessageBubble key={i} msg={msg} />
            ))}
            {isPending && (
              <div className="flex gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600">
                  <Sparkles className="size-4 text-white" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm bg-muted px-4 py-3 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Thinking…
                </div>
              </div>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="size-4 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">Error</p>
                  <p className="text-xs opacity-80">{error}</p>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t p-3">
        {messages.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.slice(0, 3).map((qp) => (
              <button
                key={qp.label}
                onClick={() => sendMessage(qp.text)}
                disabled={isPending}
                className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted transition-colors disabled:opacity-50"
              >
                {qp.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isPending}
            rows={1}
            placeholder="Ask anything about your institution… (Enter to send)"
            className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 max-h-32 overflow-y-auto"
            style={{ fieldSizing: "content" } as React.CSSProperties}
          />
          <Button
            size="icon"
            className="size-10 shrink-0 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700"
            disabled={!input.trim() || isPending}
            onClick={() => sendMessage(input)}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
          AI responses are grounded in live ERP data · Always verify before acting
        </p>
      </div>
    </div>
  );
}
