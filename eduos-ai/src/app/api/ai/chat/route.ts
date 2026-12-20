import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@/lib/supabase/server";

const MAX_REQUESTS_PER_DAY = 50;
const MAX_HISTORY_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 4000;
const SCHOOL_WIDE_CONTEXT_ROLES = ["super_admin", "institution_owner", "principal", "admin", "accountant", "hod"];

// Pull live institution context to ground Gemini's responses
async function getInstitutionContext(institutionId: string) {
  const supabase = await createClient();

  const [
    { count: students },
    { count: faculty },
    { data: insights },
    { data: attendance },
    { data: finance },
  ] = await Promise.all([
    supabase.from("students").select("*", { count: "exact", head: true }).eq("institution_id", institutionId).eq("status", "active"),
    supabase.from("app_users").select("*", { count: "exact", head: true }).eq("institution_id", institutionId).in("role", ["teacher", "hod"]),
    supabase.from("ai_insights").select("title,description,severity").eq("institution_id", institutionId).eq("is_resolved", false).order("generated_at", { ascending: false }).limit(5),
    supabase.rpc("institution_attendance_pct", { p_institution_id: institutionId }),
    supabase.from("finance_dashboard_summary").select("*").eq("institution_id", institutionId).maybeSingle(),
  ]);

  const avgAtt = attendance === null || attendance === undefined ? null : Math.round(Number(attendance));

  const fin = finance as { total_collected?: number; total_pending?: number } | null;

  return {
    totalStudents: students ?? 0,
    totalFaculty: faculty ?? 0,
    avgAttendancePct: avgAtt,
    totalCollected: fin?.total_collected ?? null,
    totalPending: fin?.total_pending ?? null,
    activeInsights: (insights as { title: string; description: string; severity: string }[] | null) || [],
  };
}

function getSystemPromptForRole(role: string): string {
  const base = `You are EduOS AI Copilot — an intelligent assistant embedded inside an AI-native School & College ERP system called EduOS. You speak with Markdown formatting. Provide structured, beautiful output using headings, lists, tables, and bold text.`;

  const commonRules = `\nRules:
1. Be concise but insightful. Use bullet points, bold text, and short paragraphs.
2. Always ground your answers in the LIVE INSTITUTION DATA provided in the context.
3. When data is missing or insufficient, say so clearly.
4. Format currency in Indian Rupees (₹).
5. Output valid Markdown. If generating a table, use Markdown table syntax.`;

  switch (role) {
    case "teacher":
    case "hod":
      return base + `\n\nAs an Academic Assistant, you specialize in:
- Generating Lesson Plans and Worksheets
- Creating Question Papers and Exam Blueprints
- Analyzing Student Performance and suggesting Remedial Learning
- Drafting Homework assignments
If asked to generate a question paper, provide a well-structured markdown document.` + commonRules;

    case "super_admin":
    case "institution_owner":
    case "principal":
    case "admin":
      return base + `\n\nAs an Executive Assistant, you specialize in:
- Analyzing School Performance, Attendance, and Financial Health
- Drafting Official Circulars, Notices, and Communications
- Providing Operational Insights and Anomaly Detection
- Suggesting workflow automation improvements.` + commonRules;

    case "student":
      return base + `\n\nAs a Study Assistant, you specialize in:
- Solving academic doubts and explaining concepts simply
- Generating personalized practice quizzes and revision timetables
- Helping students understand their own performance.` + commonRules;

    case "parent":
      return base + `\n\nAs a Parent Assistant, you specialize in:
- Summarizing child performance and attendance insights
- Explaining fee structures and deadlines calmly and clearly.` + commonRules;

    default:
      return base + commonRules;
  }
}

export async function POST(req: NextRequest) {
  try {
    // Auth check
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Get the user's institution
    const { data: appUser } = await supabase
      .from("app_users")
      .select("institution_id, full_name, role")
      .eq("id", user.id)
      .single();

    if (!appUser?.institution_id) {
      return NextResponse.json({ error: "No institution found" }, { status: 403 });
    }

    // Atomic, server-managed rate limit (users can no longer reset their own counter).
    const { data: allowed, error: limitError } = await supabase.rpc("consume_rate_limit", {
      p_endpoint: "/api/ai/chat",
      p_max_requests: MAX_REQUESTS_PER_DAY,
      p_window_hours: 24,
    });
    if (limitError) {
      console.error("[AI Chat] rate limit check failed", limitError.message);
      return NextResponse.json({ error: "AI assistant is temporarily unavailable." }, { status: 503 });
    }
    if (!allowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Please try again tomorrow." }, { status: 429 });
    }

    const { messages, institutionName } = await req.json() as {
      messages: { role: "user" | "model"; parts: { text: string }[] }[];
      institutionName: string;
    };

    if (!Array.isArray(messages) || !messages.length) {
      return NextResponse.json({ error: "No messages provided" }, { status: 400 });
    }
    // Bound cost: keep the last N turns and cap each message's length.
    const trimmed = messages.slice(-MAX_HISTORY_MESSAGES).map((m) => ({
      role: m.role === "model" ? ("model" as const) : ("user" as const),
      parts: [{ text: String(m.parts?.[0]?.text ?? "").slice(0, MAX_MESSAGE_CHARS) }],
    }));
    if (!trimmed[trimmed.length - 1].parts[0].text.trim()) {
      return NextResponse.json({ error: "Empty message" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "paste_your_key_here") {
      return NextResponse.json({ error: "GEMINI_API_KEY not configured in .env.local" }, { status: 503 });
    }

    // Only leadership and finance roles get school-wide figures in the prompt.
    const ctx = SCHOOL_WIDE_CONTEXT_ROLES.includes(appUser.role)
      ? await getInstitutionContext(appUser.institution_id)
      : null;

    const safeInstitutionName = String(institutionName || "").slice(0, 120).replace(/["`]/g, "");
    const contextBlock = ctx === null
      ? `You are speaking with a ${appUser.role}. Do not reveal or guess school-wide financial or attendance figures.
Today's date: ${new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`
      : `
LIVE INSTITUTION DATA for "${safeInstitutionName}":
- Active Students: ${ctx.totalStudents}
- Teaching Faculty: ${ctx.totalFaculty}
- Average Attendance: ${ctx.avgAttendancePct !== null ? `${ctx.avgAttendancePct}%` : "No data"}
- Fee Collected: ${ctx.totalCollected !== null ? `₹${ctx.totalCollected.toLocaleString("en-IN")}` : "No data"}
- Fee Pending: ${ctx.totalPending !== null ? `₹${ctx.totalPending.toLocaleString("en-IN")}` : "No data"}
- Active AI Alerts (${ctx.activeInsights.length}):
${ctx.activeInsights.map((i) => `  • [${i.severity.toUpperCase()}] ${i.title}: ${i.description}`).join("\n") || "  None"}

You are speaking with: ${(appUser as { full_name: string; role: string }).full_name} (Role: ${(appUser as { full_name: string; role: string }).role})
Today's date: ${new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
`.trim();

    const genAI = new GoogleGenerativeAI(apiKey);
    const systemPrompt = getSystemPromptForRole(appUser.role);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: `${systemPrompt}\n\n${contextBlock}`,
    });

    // Build history (all but the last user message)
    const history = trimmed.slice(0, -1);
    const lastMessage = trimmed[trimmed.length - 1];

    const chat = model.startChat({ history });
    const result = await chat.sendMessage(lastMessage.parts[0].text);
    const text = result.response.text();

    return NextResponse.json({ text });
  } catch (err) {
    console.error("[AI Chat]", err);
    return NextResponse.json({ error: "The AI assistant could not answer right now. Please try again." }, { status: 500 });
  }
}
