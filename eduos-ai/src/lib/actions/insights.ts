"use server";

import { revalidatePath } from "next/cache";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import { getDashboardStats } from "@/lib/data/dashboard";

export async function generateBoardReport() {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };
  if (!["super_admin", "institution_owner", "principal", "admin"].includes(session.appUser.role)) {
    return { error: "Only school leadership can generate the board report." };
  }

  const supabase = await createClient();
  const stats = await getDashboardStats(session.institution.id);

  const collected = stats.finance?.total_collected ?? 0;
  const pending = stats.finance?.total_pending ?? 0;

  let description = `Active Students: ${stats.totalStudents}, Faculty: ${stats.totalFaculty}, Avg Attendance: ${
    stats.overallAttendancePct !== null ? `${stats.overallAttendancePct}%` : "N/A"
  }, Fees Collected: ₹${collected.toLocaleString("en-IN")}, Pending: ₹${pending.toLocaleString("en-IN")}.`;

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== "paste_your_key_here") {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
      const res = await model.generateContent(
        `Write a concise 2-sentence executive board summary for "${session.institution.name}" based on live data: ${description} Pending Admissions Enquiries: ${stats.pendingEnquiries}.`
      );
      const aiText = res.response.text().trim();
      if (aiText) description = aiText;
    } catch {
      // Fall back to computed numeric summary if Gemini is temporarily unavailable
    }
  }

  const { error } = await supabase.from("ai_insights").insert({
    institution_id: session.institution.id,
    insight_type: "board_report",
    severity: "info",
    title: `Executive Board Report — ${new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" })}`,
    description,
    metrics: {
      generated_by: session.appUser.id,
      total_students: stats.totalStudents,
      total_faculty: stats.totalFaculty,
      attendance_pct: stats.overallAttendancePct,
      fees_collected: collected,
      fees_pending: pending,
    },
    is_resolved: false,
  });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/ai-insights");
  return { success: true };
}
