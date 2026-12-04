"use client";

import { useState, useTransition } from "react";
import {
  Megaphone,
  MessageCircle,
  Mail,
  Smartphone,
  Send,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Clock,
  Activity,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { publishAnnouncement } from "@/lib/actions/announcements";
import { useRouter } from "next/navigation";
import type { Announcement } from "@/types/database";

interface ClassOption {
  id: string;
  name: string;
}

const CAN_BROADCAST_ROLES = new Set([
  "super_admin",
  "institution_owner",
  "principal",
  "admin",
  "hod",
  "teacher",
]);

export function CommunicationClient({
  announcements,
  role,
  institutionName,
  classes = [],
}: {
  announcements: Announcement[];
  role: string;
  institutionName: string;
  classes?: ClassOption[];
}) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("All Parents");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [channels, setChannels] = useState({ whatsapp: true, email: true, sms: false });
  const [isSent, setIsSent] = useState(false);
  const [recipientCount, setRecipientCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const canBroadcast = CAN_BROADCAST_ROLES.has(role);

  const handleAiWrite = async () => {
    setError(null);
    setIsAiGenerating(true);
    try {
      const topicHint = title.trim() || message.trim() || "an important school update";
      const prompt = `Draft a concise, clear, warm official school announcement for "${institutionName}" addressed to "${audience}" about: ${topicHint}. Format it cleanly for WhatsApp/In-app notification (under 120 words, no markdown headings, ready to send).`;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionName,
          messages: [{ role: "user", parts: [{ text: prompt }] }],
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error || !data.text) {
        setError(data.error || "Unable to generate AI draft right now.");
      } else {
        setMessage(data.text.trim());
        if (!title.trim()) {
          setTitle(`Update for ${audience}`);
        }
      }
    } catch {
      setError("Network error while contacting AI assistant.");
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleBroadcast = () => {
    if (!message.trim()) return;
    setError(null);
    setIsSent(false);

    startTransition(async () => {
      const formData = new FormData();
      formData.append("title", title.trim() || `Broadcast: ${audience}`);
      formData.append("body", message.trim());
      formData.append("audience", audience);
      if (selectedClassId) {
        formData.append("classId", selectedClassId);
      }

      const res = await publishAnnouncement(formData);
      if (res?.error) {
        setError(res.error);
      } else {
        setIsSent(true);
        setRecipientCount(typeof res?.recipientCount === "number" ? res.recipientCount : null);
        setTitle("");
        setMessage("");
        router.refresh();
        setTimeout(() => setIsSent(false), 5000);
      }
    });
  };

  return (
    <div className="flex flex-col gap-8 pb-10">
      <PageHeader
        badge="COMMUNICATION HUB"
        title="Omnichannel Broadcast"
        description="Publish announcements and notify parents, students, and staff across portals."
        icon={<Megaphone className="size-6" />}
      />

      {canBroadcast && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Composer */}
          <div className="flex flex-col gap-6">
            <Card className="border-slate-200/80 shadow-sm bg-white">
              <CardHeader className="bg-slate-50/70 border-b border-slate-100 py-4">
                <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                  <Megaphone className="size-5 text-indigo-600" /> Compose Broadcast
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex flex-col gap-5">
                  {error && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                      <AlertCircle className="size-4 mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {isSent && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
                      <CheckCircle2 className="size-4 mt-0.5 shrink-0" />
                      <span>
                        Announcement published
                        {recipientCount !== null
                          ? ` and queued in-app notifications for ${recipientCount} recipient${recipientCount === 1 ? "" : "s"}.`
                          : "."}
                      </span>
                    </div>
                  )}

                  {/* Target Audience */}
                  <div>
                    <Label className="text-slate-600 mb-2 block">Target Audience</Label>
                    <div className="flex flex-wrap gap-2">
                      {["All Parents", "Staff Only", "Defaulters", "All Students"].map((aud) => (
                        <Badge
                          key={aud}
                          variant="outline"
                          className={`cursor-pointer px-3 py-1.5 transition-colors ${
                            audience === aud && !selectedClassId
                              ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                              : "hover:bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                          onClick={() => {
                            setAudience(aud);
                            setSelectedClassId("");
                          }}
                        >
                          {aud}
                        </Badge>
                      ))}
                      {classes.slice(0, 6).map((c) => (
                        <Badge
                          key={c.id}
                          variant="outline"
                          className={`cursor-pointer px-3 py-1.5 transition-colors ${
                            selectedClassId === c.id
                              ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                              : "hover:bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                          onClick={() => {
                            setSelectedClassId(c.id);
                            setAudience(`${c.name} Parents`);
                          }}
                        >
                          {c.name}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Subject / Title */}
                  <div>
                    <Label htmlFor="broadcast-title" className="text-slate-600 mb-2 block">
                      Subject / Title
                    </Label>
                    <Input
                      id="broadcast-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={`e.g. Important Update for ${audience}`}
                    />
                  </div>

                {/* AI Magic Button */}
                <div className="flex justify-between items-end">
                  <Label className="text-slate-600">Message Content</Label>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleAiWrite}
                    disabled={isAiGenerating || isPending}
                    className="h-8 text-xs bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100 hover:text-indigo-700 font-medium"
                  >
                    {isAiGenerating ? <Activity className="size-3.5 mr-1.5 animate-spin" /> : <Sparkles className="size-3.5 mr-1.5" />}
                    {isAiGenerating ? 'AI is thinking...' : 'Draft with AI'}
                  </Button>
                </div>

                {/* Message Textarea */}
                <textarea 
                  className="w-full min-h-[160px] p-4 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none transition-all"
                  placeholder="Type your message here..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={isPending}
                />

                {/* Channels */}
                <div>
                  <Label className="text-slate-600 mb-3 block">Broadcast Channels</Label>
                  <div className="grid grid-cols-3 gap-3">
                    <div 
                      onClick={() => setChannels({...channels, whatsapp: !channels.whatsapp})}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${channels.whatsapp ? 'bg-emerald-50 border-emerald-200 text-emerald-700 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`}
                    >
                      <MessageCircle className={`size-6 ${channels.whatsapp ? 'text-emerald-600' : ''}`} />
                      <span className="text-xs font-bold">WhatsApp</span>
                    </div>
                    <div 
                      onClick={() => setChannels({...channels, email: !channels.email})}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${channels.email ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`}
                    >
                      <Mail className={`size-6 ${channels.email ? 'text-blue-600' : ''}`} />
                      <span className="text-xs font-bold">Email</span>
                    </div>
                    <div 
                      onClick={() => setChannels({...channels, sms: !channels.sms})}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${channels.sms ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`}
                    >
                      <Smartphone className={`size-6 ${channels.sms ? 'text-indigo-600' : ''}`} />
                      <span className="text-xs font-bold">SMS</span>
                    </div>
                  </div>
                </div>

                {/* Send Button */}
                <Button
                  className={`w-full h-12 text-base font-bold shadow-md transition-all ${
                    isSent ? "bg-emerald-500 hover:bg-emerald-600" : "bg-indigo-600 hover:bg-indigo-700"
                  }`}
                  disabled={!message.trim() || isPending || (!channels.whatsapp && !channels.email && !channels.sms)}
                  onClick={handleBroadcast}
                >
                  {isPending ? (
                    <>
                      <Activity className="size-5 mr-2 animate-spin" /> Publishing broadcast...
                    </>
                  ) : isSent ? (
                    <>
                      <CheckCircle2 className="size-5 mr-2" /> Broadcast Sent!
                    </>
                  ) : (
                    <>
                      <Send className="size-4 mr-2" /> Send Broadcast
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Phone Preview */}
        <div className="flex items-center justify-center bg-slate-50 rounded-3xl border border-slate-200/80 p-8">
          {/* Smartphone Mockup */}
          <div className="w-[320px] h-[620px] bg-slate-900 rounded-[3rem] p-3 shadow-2xl relative flex flex-col border-[6px] border-slate-800">
            {/* Dynamic Island Notch */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-24 h-6 bg-black rounded-full z-20"></div>

            {/* Screen */}
            <div className="flex-1 bg-[#efeae2] rounded-[2.2rem] overflow-hidden flex flex-col relative z-10">
              {/* WhatsApp Header */}
              <div className="bg-[#075e54] text-white px-4 pt-10 pb-3 flex items-center gap-3 shadow-md">
                <div className="size-8 bg-white/20 rounded-full flex items-center justify-center shrink-0">
                  <span className="font-bold text-xs">
                    {institutionName.slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm leading-tight truncate">
                    {institutionName}
                  </h3>
                  <p className="text-[10px] text-emerald-100">Official School Channel</p>
                </div>
              </div>

              {/* Chat Preview Area */}
              <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3 bg-[#efeae2]">
                <div className="flex justify-center">
                  <span className="bg-emerald-100/90 text-emerald-800 text-[10px] px-2.5 py-1 rounded-lg font-medium shadow-sm">
                    Today • {audience}
                  </span>
                </div>

                {message ? (
                  <div className="bg-white p-3 rounded-2xl rounded-tl-sm shadow-sm max-w-[92%] relative">
                    {title.trim() && (
                      <p className="text-xs font-bold text-slate-900 mb-1">{title.trim()}</p>
                    )}
                    <p
                      className="text-[13px] text-slate-800 whitespace-pre-wrap leading-snug font-[400]"
                      style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}
                    >
                      {message}
                    </p>
                    <div className="text-[9px] text-slate-400 text-right mt-1 font-medium">
                      Just now
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center opacity-60">
                    <Smartphone className="size-10 text-slate-400 mb-2" />
                    <p className="text-sm font-medium text-slate-600">Live Broadcast Preview</p>
                    <p className="text-xs text-slate-500 max-w-[200px]">
                      Type a message to preview how it renders for recipients.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Previous Broadcasts Log */}
      <div className="mt-2">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
          <Clock className="size-5 text-slate-400" /> Recent Broadcasts
        </h3>
        {announcements.length === 0 ? (
          <Card className="border-slate-200/80 shadow-sm">
            <CardContent className="p-8 text-center text-sm text-slate-500">
              No announcements have been published yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {announcements.map((a) => (
              <Card key={a.id} className="border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 capitalize">
                      {a.audience === "class"
                        ? classes.find((c) => c.id === a.class_id)?.name || "Class"
                        : a.audience || "Parents"}
                    </Badge>
                    <span className="text-xs text-slate-400 shrink-0" suppressHydrationWarning>
                      {new Date(a.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="font-semibold text-slate-800 text-sm mb-1 line-clamp-1">
                    {a.title}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-3 whitespace-pre-line">{a.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
