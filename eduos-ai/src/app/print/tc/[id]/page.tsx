import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "@/components/print/print-button";

export const metadata = {
  title: "Transfer Certificate | EduOS",
};

async function getStudentForTC(institutionId: string, studentId: string) {
  const supabase = await createClient();
  const { data: student } = await supabase
    .from("students")
    .select(`
      *,
      enrollment:student_enrollments(*, class:classes(*), section:sections(*)),
      parents:student_parents(*, parent:parents(*))
    `)
    .eq("institution_id", institutionId)
    .eq("id", studentId)
    .single();
  return student;
}

export default async function TransferCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { id } = await params;
  const student = await getStudentForTC(session.institution.id, id);

  if (!student) notFound();

  const fullName = `${student.first_name} ${student.last_name || ""}`.trim();
  const parentsArr: any[] = Array.isArray(student.parents) ? student.parents : [];
  const parentPrimary = parentsArr.find((p: any) => p.is_primary)?.parent || parentsArr[0]?.parent;
  const parentName = parentPrimary
    ? `${parentPrimary.first_name} ${parentPrimary.last_name || ""}`.trim()
    : student.parent_phone || "_________________";

  const enrollmentArr: any[] = Array.isArray(student.enrollment) ? student.enrollment : [];
  const enrollment = enrollmentArr[0] || null;
  const className = enrollment?.class?.name || "_________________";
  const tcNumber = `TC-${new Date().getFullYear()}-${(student.student_number || "").replace(/[^0-9]/g, "") || Math.floor(Math.random() * 9999)}`;
  const issueDate = formatDate(new Date().toISOString());

  return (
    <div className="min-h-screen bg-neutral-100 flex items-start justify-center p-8 print:p-0 print:bg-white text-black">
      <div className="w-full max-w-[800px] bg-white p-12 shadow-lg print:shadow-none border border-neutral-300">

        {/* Header */}
        <div className="text-center mb-10 pb-6 border-b-2 border-neutral-800">
          <h1 className="text-4xl font-serif font-bold uppercase tracking-widest text-neutral-900">
            {session.institution.name}
          </h1>
          <p className="text-sm mt-2 text-neutral-600 uppercase tracking-wide">
            Recognized by the Department of Education
          </p>
          <div className="mt-6 flex justify-between items-center text-sm font-semibold">
            <span>TC No: {tcNumber}</span>
            <span>Admission No: {student.student_number}</span>
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-12">
          <h2 className="text-2xl font-serif font-bold underline underline-offset-8">
            TRANSFER CERTIFICATE
          </h2>
        </div>

        {/* Content */}
        <div className="space-y-6 text-lg leading-relaxed px-4 font-serif">
          {[
            { label: "1. Name of Pupil", value: <span className="uppercase font-bold">{fullName}</span> },
            { label: "2. Parent / Guardian Name", value: parentName },
            { label: "3. Nationality", value: "INDIAN" },
            { label: "4. Date of Birth", value: student.date_of_birth ? formatDate(student.date_of_birth) : "_________________" },
            { label: "5. Class currently studying in", value: className },
            { label: "6. Date of Admission", value: student.admission_date ? formatDate(student.admission_date) : "_________________" },
            { label: "7. Conduct and Character", value: "GOOD" },
            { label: "8. Date of leaving school", value: issueDate },
            { label: "9. Reason for leaving", value: "Parent's Request" },
          ].map(({ label, value }) => (
            <div key={label} className="flex gap-4 items-end">
              <span className="font-semibold whitespace-nowrap min-w-[260px]">{label}:</span>
              <span className="border-b border-black border-dashed flex-1 px-2 pb-1">{value}</span>
            </div>
          ))}
        </div>

        {/* Signatures */}
        <div className="mt-32 pt-8 flex justify-between px-8 text-sm font-semibold font-serif">
          <div className="text-center"><div className="w-40 border-t border-black pt-2">Prepared By</div></div>
          <div className="text-center"><div className="w-40 border-t border-black pt-2">Checked By</div></div>
          <div className="text-center"><div className="w-40 border-t border-black pt-2">Principal Signature</div></div>
        </div>

        <div className="mt-8 text-center text-xs text-neutral-500 font-sans print:hidden">
          Date of Issue: {issueDate}
        </div>
      </div>

      <PrintButton label="Print Certificate" />

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          @page { size: A4 portrait; margin: 15mm; }
          body { -webkit-print-color-adjust: exact; background: white !important; }
        }
      `}} />
    </div>
  );
}
