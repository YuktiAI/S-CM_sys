import type { Enquiry } from "@/types/database";

export const ENQUIRY_STAGES: { status: Enquiry["status"]; label: string }[] = [
  { status: "new", label: "New" },
  { status: "contacted", label: "Contacted" },
  { status: "application_started", label: "Application Started" },
  { status: "converted", label: "Converted" },
  { status: "lost", label: "Lost" },
];
