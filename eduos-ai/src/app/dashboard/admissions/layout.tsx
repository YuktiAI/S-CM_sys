import { requirePageRole } from "@/lib/page-guard";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requirePageRole(["super_admin", "institution_owner", "principal", "admin", "admission_officer"]);
  return <>{children}</>;
}
