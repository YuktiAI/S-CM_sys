import { createClient } from "@/lib/supabase/server";
import type { ClassRow, Section, AcademicYear, Campus, Department, Subject } from "@/types/database";

export async function getCurrentAcademicYear(institutionId: string): Promise<AcademicYear | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("academic_years")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("is_current", true)
    .maybeSingle();
  return (data as unknown as AcademicYear) || null;
}

export async function getAcademicYears(institutionId: string): Promise<AcademicYear[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("academic_years")
    .select("*")
    .eq("institution_id", institutionId)
    .order("start_date", { ascending: false });
  return (data as unknown as AcademicYear[]) || [];
}

export async function getCampuses(institutionId: string): Promise<Campus[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("campuses").select("*").eq("institution_id", institutionId).order("name");
  return (data as unknown as Campus[]) || [];
}

export async function getDepartments(institutionId: string): Promise<Department[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("departments").select("*").eq("institution_id", institutionId).order("name");
  return (data as unknown as Department[]) || [];
}

export async function getSubjects(institutionId: string): Promise<Subject[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("subjects").select("*").eq("institution_id", institutionId).order("name");
  return (data as unknown as Subject[]) || [];
}

export async function getClassesWithSections(institutionId: string) {
  const supabase = await createClient();
  const { data: classes } = await supabase
    .from("classes")
    .select("*")
    .eq("institution_id", institutionId)
    .order("year_level");

  const { data: sections } = await supabase
    .from("sections")
    .select("*")
    .eq("institution_id", institutionId)
    .order("name");

  const sectionsByClass = new Map<string, Section[]>();
  ((sections as unknown as Section[]) || []).forEach((s) => {
    const list = sectionsByClass.get(s.class_id) || [];
    list.push(s);
    sectionsByClass.set(s.class_id, list);
  });

  return ((classes as unknown as ClassRow[]) || []).map((c) => ({
    ...c,
    sections: sectionsByClass.get(c.id) || [],
  }));
}
