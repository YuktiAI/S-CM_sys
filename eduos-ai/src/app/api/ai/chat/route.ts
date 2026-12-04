import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@/lib/supabase/server";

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
    supabase.from("student_attendance_summary").select("attendance_pct").eq("institution_id", institutionId),
    supabase.from("finance_dashboard_summary").select("*").eq("institution_id", institutionId).maybeSingle(),
  ]);

  const attRows = (attendance as { attendance_pct: number }[] | null) || [];
  const avgAtt = attRows.length
    ? Math.round(attRows.reduce((s, r) => s + (r.attendance_pct || 0), 0) / attRows.length)
    : null;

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

    // Rate Limiting Check
    const RATE_LIMIT_WINDOW_HOURS = 24;
    const MAX_REQUESTS = 50;
    
    const { data: limitData } = await supabase
      .from("api_rate_limits")
      .select("*")
      .eq("user_id", user.id)
      .eq("endpoint", "/api/ai/chat")
      .single();

    if (limitData) {
      const windowStart = new Date(limitData.window_start);
      const hoursSinceStart = (Date.now() - windowStart.getTime()) / (1000 * 60 * 60);

      if (hoursSinceStart > RATE_LIMIT_WINDOW_HOURS) {
        await supabase
          .from("api_rate_limits")
          .update({ request_count: 1, window_start: new Date().toISOString() })
          .eq("id", limitData.id);
      } else {
        if (limitData.request_count >= MAX_REQUESTS) {
          return NextResponse.json(
            { error: "Rate limit exceeded. Please try again tomorrow." },
            { status: 429 }
          );
        }
        await supabase
          .from("api_rate_limits")
          .update({ request_count: limitData.request_count + 1 })
          .eq("id", limitData.id);
      }
    } else {
      await supabase.from("api_rate_limits").insert({
        user_id: user.id,
        endpoint: "/api/ai/chat",
        request_count: 1,
      });
    }

    const { messages, institutionName } = await req.json() as {
      messages: { role: "user" | "model"; parts: { text: string }[] }[];
      institutionName: string;
    };

    if (!messages?.length) {
      return NextResponse.json({ error: "No messages provided" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "paste_your_key_here") {
      return NextResponse.json({ error: "GEMINI_API_KEY not configured in .env.local" }, { status: 503 });
    }

    // Fetch live context
    const ctx = await getInstitutionContext(appUser.institution_id);

    const contextBlock = `
LIVE INSTITUTION DATA for "${institutionName}":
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
    const history = messages.slice(0, -1);
    const lastMessage = messages[messages.length - 1];

    const chat = model.startChat({ history });
    const result = await chat.sendMessage(lastMessage.parts[0].text);
    const text = result.response.text();

    return NextResponse.json({ text });
  } catch (err) {
    console.error("[AI Chat]", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
