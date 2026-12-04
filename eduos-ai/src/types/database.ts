// Hand-written to match supabase/migrations/*.sql.
// Once you have a live Supabase project, replace this with generated types:
//   npx supabase gen types typescript --project-id <ref> > src/types/database.ts

export type AppRole =
  | "super_admin"
  | "institution_owner"
  | "principal"
  | "admin"
  | "hod"
  | "teacher"
  | "accountant"
  | "admission_officer"
  | "transport_manager"
  | "hostel_warden"
  | "librarian"
  | "parent"
  | "student";

export type InsightSeverity = "info" | "low" | "medium" | "high" | "critical";

export interface Institution {
  id: string;
  name: string;
  institution_type: "school" | "college" | "university_group";
  registration_number: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  subscription_plan: "starter" | "professional" | "enterprise";
  status: "trial" | "active" | "suspended" | "cancelled";
  branding: { logo?: string; primary_color?: string; secondary_color?: string; domain?: string };
  created_at: string;
  updated_at: string;
}

export interface AcademicYear {
  id: string;
  institution_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
}

export interface Campus {
  id: string;
  institution_id: string;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
}

export interface Department {
  id: string;
  institution_id: string;
  campus_id: string;
  name: string;
  code: string;
  hod_id: string | null;
}

export interface AppUser {
  id: string;
  institution_id: string | null;
  campus_id: string | null;
  role: AppRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  status: "active" | "inactive" | "invited";
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  institution_id: string;
  user_id: string | null;
  student_number: string;
  admission_number: string | null;
  first_name: string;
  last_name: string | null;
  date_of_birth: string | null;
  gender: "male" | "female" | "other" | null;
  blood_group: string | null;
  address: string | null;
  photo_url: string | null;
  status: "active" | "inactive" | "transferred" | "graduated" | "alumni";
  parent_phone?: string | null;
  parent_pin?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudentEnrollment {
  id: string;
  institution_id: string;
  student_id: string;
  academic_year_id: string;
  class_id: string;
  section_id: string | null;
  roll_number: string | null;
  enrollment_status: "enrolled" | "promoted" | "repeated" | "transferred_out" | "dropped";
  created_at: string;
}

export interface ClassRow {
  id: string;
  institution_id: string;
  campus_id: string;
  department_id: string | null;
  name: string;
  year_level: number | null;
  created_at: string;
}

export interface Section {
  id: string;
  institution_id: string;
  class_id: string;
  name: string;
  capacity: number;
  class_teacher_id: string | null;
  academic_year_id: string | null;
  created_at: string;
}

export interface Subject {
  id: string;
  institution_id: string;
  department_id: string | null;
  name: string;
  code: string;
  credits: number | null;
  created_at: string;
}

export interface AttendanceSession {
  id: string;
  institution_id: string;
  section_id: string;
  subject_id: string | null;
  faculty_id: string | null;
  attendance_date: string;
  session_label: string;
  created_at: string;
}

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface StudentAttendance {
  id: string;
  institution_id: string;
  attendance_session_id: string;
  student_id: string;
  status: AttendanceStatus;
  marked_by: string | null;
  marked_at: string;
}

export interface Enquiry {
  id: string;
  institution_id: string;
  admission_cycle_id: string | null;
  student_name: string;
  parent_name: string | null;
  email: string | null;
  phone: string;
  interested_class_id: string | null;
  source: "website" | "walk_in" | "referral" | "phone" | "social_media" | "other" | null;
  status: "new" | "contacted" | "application_started" | "converted" | "lost";
  assigned_to: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeeCategory {
  id: string;
  institution_id: string;
  name: string;
  code: string;
}

export interface Invoice {
  id: string;
  institution_id: string;
  student_id: string;
  assignment_id: string | null;
  invoice_number: string;
  fee_category_id: string | null;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  due_date: string | null;
  status: "unpaid" | "partially_paid" | "paid" | "overdue" | "cancelled";
  created_at: string;
}

export interface Payment {
  id: string;
  institution_id: string;
  student_id: string;
  invoice_id: string | null;
  amount: number;
  payment_method: "cash" | "card" | "upi" | "bank_transfer" | "cheque" | "online_gateway";
  transaction_reference: string | null;
  status: "completed" | "pending" | "failed" | "refunded";
  paid_at: string;
  received_by: string | null;
}

export interface Exam {
  id: string;
  institution_id: string;
  academic_year_id: string;
  name: string;
  exam_type: "unit_test" | "mid_term" | "final" | "practical" | "internal_assessment";
  start_date: string | null;
  end_date: string | null;
}

export interface StudentMark {
  id: string;
  institution_id: string;
  student_id: string;
  exam_subject_id: string;
  marks_obtained: number | null;
  grade: string | null;
  status: "pending" | "evaluated" | "absent" | "withheld";
}

export interface Announcement {
  id: string;
  institution_id: string;
  created_by: string | null;
  title: string;
  body: string;
  audience: "all" | "staff" | "teachers" | "parents" | "students" | "class" | "section";
  class_id: string | null;
  section_id: string | null;
  published_at: string | null;
  created_at: string;
}

export interface AiInsight {
  id: string;
  institution_id: string;
  student_id: string | null;
  insight_type: string;
  severity: InsightSeverity;
  title: string;
  description: string;
  recommendation: { label: string; action_type: string; payload?: unknown }[] | null;
  is_resolved: boolean;
  generated_at: string;
}

export interface FinanceDashboardSummary {
  institution_id: string;
  total_billed: number;
  total_collected: number;
  total_pending: number;
  overdue_invoice_count: number;
}

export interface StudentAttendanceSummary {
  institution_id: string;
  student_id: string;
  present_count: number;
  total_count: number;
  attendance_pct: number;
}

// --- Phase 2: HR & Payroll -------------------------------------------

export interface Employee {
  id: string;
  institution_id: string;
  user_id: string;
  campus_id: string | null;
  department_id: string | null;
  employee_number: string;
  designation: string | null;
  joining_date: string | null;
  status: "active" | "inactive" | "on_leave" | "terminated";
  created_at: string;
}

export type StaffAttendanceStatus = "present" | "absent" | "late" | "on_leave";
export type StaffAttendanceSource = "manual" | "biometric" | "import" | "api";

export interface StaffAttendance {
  id: string;
  institution_id: string;
  employee_id: string;
  attendance_date: string;
  check_in: string | null;
  check_out: string | null;
  status: StaffAttendanceStatus;
  source: StaffAttendanceSource;
  device_id: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeaveType {
  id: string;
  institution_id: string;
  name: string;
  max_days_per_year: number | null;
}

export interface LeaveRequest {
  id: string;
  institution_id: string;
  employee_id: string;
  leave_type_id: string | null;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  approved_by: string | null;
  created_at: string;
}

// --- Phase 2: Transport -------------------------------------------

export interface Vehicle {
  id: string;
  institution_id: string;
  campus_id: string | null;
  registration_number: string;
  vehicle_type: "bus" | "van" | "minibus" | null;
  capacity: number | null;
  status: "active" | "maintenance" | "retired";
}

export interface Driver {
  id: string;
  institution_id: string;
  employee_id: string | null;
  full_name: string;
  license_number: string | null;
  phone: string | null;
}

export interface RouteRow {
  id: string;
  institution_id: string;
  campus_id: string | null;
  name: string;
  code: string;
  vehicle_id: string | null;
  driver_id: string | null;
}

export interface RouteStop {
  id: string;
  institution_id: string;
  route_id: string;
  stop_name: string;
  sequence_number: number;
  pickup_time: string | null;
}

// --- Phase 2: Hostel -------------------------------------------

export interface Hostel {
  id: string;
  institution_id: string;
  campus_id: string | null;
  name: string;
  gender_type: "boys" | "girls" | "mixed" | null;
}

export interface HostelRoom {
  id: string;
  institution_id: string;
  hostel_id: string;
  room_number: string;
  capacity: number;
}

export interface HostelBedAllocation {
  id: string;
  institution_id: string;
  student_id: string;
  room_id: string;
  bed_label: string;
  allocated_from: string;
  allocated_to: string | null;
  status: "active" | "vacated";
}

// --- Phase 2: Library -------------------------------------------

export interface BookCategory {
  id: string;
  institution_id: string;
  name: string;
}

export interface Book {
  id: string;
  institution_id: string;
  category_id: string | null;
  isbn: string | null;
  title: string;
  author: string | null;
  publisher: string | null;
  total_copies: number;
}

export interface BookCopy {
  id: string;
  institution_id: string;
  book_id: string;
  barcode: string;
  status: "available" | "issued" | "lost" | "damaged";
}

export interface BookIssue {
  id: string;
  institution_id: string;
  copy_id: string;
  student_id: string | null;
  employee_id: string | null;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
}

// --- Phase 3: Workflow Automation -------------------------------------------

export type WorkflowTriggerEvent =
  | "attendance_below_threshold"
  | "fee_overdue"
  | "academic_risk_detected"
  | "ai_insight_created";

export interface Workflow {
  id: string;
  institution_id: string;
  name: string;
  description: string | null;
  trigger_event: WorkflowTriggerEvent;
  status: "active" | "paused" | "draft";
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkflowCondition {
  id: string;
  institution_id: string;
  workflow_id: string;
  field: string;
  operator: "eq" | "neq" | "lt" | "lte" | "gt" | "gte";
  value: string;
}

export type WorkflowActionType =
  | "notify_parent"
  | "notify_student"
  | "notify_staff_role"
  | "create_counselling_task"
  | "resolve_insight";

export interface WorkflowAction {
  id: string;
  institution_id: string;
  workflow_id: string;
  action_type: WorkflowActionType;
  config: Record<string, unknown>;
  sequence: number;
}

export interface WorkflowExecution {
  id: string;
  institution_id: string;
  workflow_id: string;
  student_id: string | null;
  status: "success" | "skipped_condition" | "failed";
  detail: string | null;
  actions_run: unknown[];
  started_at: string;
  completed_at: string | null;
}

// --- Timetable -------------------------------------------

export interface TimeSlot {
  id: string;
  institution_id: string;
  campus_id: string;
  day_of_week: number; // 1 = Monday .. 7 = Sunday
  period_number: number;
  label: string;
  start_time: string;
  end_time: string;
  is_break: boolean;
}

export interface Classroom {
  id: string;
  institution_id: string;
  campus_id: string;
  name: string;
  capacity: number | null;
  room_type: "classroom" | "lab" | "auditorium" | "other" | null;
}

export interface TimetableEntry {
  id: string;
  institution_id: string;
  academic_year_id: string;
  section_id: string;
  time_slot_id: string;
  subject_id: string | null;
  faculty_id: string | null;
  classroom_id: string | null;
}

// This project queries Supabase with an untyped client (see
// src/lib/supabase/{client,server}.ts) and casts results to these
// interfaces at the data-access layer (src/lib/data/*.ts). Once you run
// `npx supabase gen types typescript --project-id <ref>` against a real
// project, you can switch to the generated Database type for full
// query-level type safety and drop the `as unknown as X` casts.
