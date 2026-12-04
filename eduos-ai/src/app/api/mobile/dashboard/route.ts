import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Mobile clients will send their Supabase access token in the Authorization header.
// We use it to create an authenticated Supabase client for this request.
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Missing Authorization header" }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    
    // Create a Supabase client with the user's access token
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: authHeader,
        },
      },
    });

    // 1. Verify user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Invalid token or unauthorized" }, { status: 401 });
    }

    // 2. Get AppUser and Institution
    const { data: appUser } = await supabase
      .from("app_users")
      .select("*, institution:institutions(id, name, logo_url)")
      .eq("id", user.id)
      .single();

    if (!appUser) {
      return NextResponse.json({ error: "User profile not found" }, { status: 404 });
    }

    const institutionId = appUser.institution_id;

    // 3. Fetch specific dashboard stats based on role
    const payload: any = {
      user: {
        id: appUser.id,
        fullName: appUser.full_name,
        role: appUser.role,
        email: appUser.email,
        institution: appUser.institution,
      },
      dashboard: {}
    };

    if (appUser.role === "student") {
      // Student-specific mobile dashboard
      const { data: student } = await supabase
        .from("students")
        .select("id, student_number")
        .eq("user_id", user.id)
        .single();
      
      if (student) {
        // Fetch courses, attendance, etc.
        const [coursesReq, tasksReq] = await Promise.all([
          supabase.from("courses").select("id, title").eq("institution_id", institutionId).eq("status", "published").limit(5),
          supabase.from("tasks").select("id, title, due_date, status").eq("student_id", student.id).eq("status", "open").limit(5)
        ]);
        payload.dashboard.courses = coursesReq.data || [];
        payload.dashboard.pendingTasks = tasksReq.data || [];
      }
    } else {
      // Staff/Admin mobile dashboard
      const [studentsReq, insightsReq] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).eq("institution_id", institutionId).eq("status", "active"),
        supabase.from("ai_insights").select("title, severity").eq("institution_id", institutionId).eq("is_resolved", false).limit(3)
      ]);
      payload.dashboard.activeStudents = studentsReq.count || 0;
      payload.dashboard.topInsights = insightsReq.data || [];
    }

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[Mobile API Error]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
