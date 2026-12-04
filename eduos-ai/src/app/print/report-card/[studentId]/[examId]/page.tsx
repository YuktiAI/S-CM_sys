import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getStudentReportCard } from "@/lib/data/examinations";
import { formatDate } from "@/lib/utils";
import Image from "next/link";

export default async function ReportCardPrintPage({
  params
}: {
  params: Promise<{ studentId: string; examId: string }>
}) {
  const session = await getSession();
  if (!session) return null;

  const { studentId, examId } = await params;

  const { student, exam, performance } = await getStudentReportCard(
    session.institution.id,
    studentId,
    examId
  );

  if (!student || !exam) notFound();

  // Find the active class from enrollments
  const activeClass = student.classes?.find((c: any) => c.enrollment_status === 'enrolled')?.class;

  const totalObtained = performance.reduce((acc: number, p: any) => acc + (p.marks_obtained || 0), 0);
  const totalMax = performance.reduce((acc: number, p: any) => acc + (p.max_marks || 0), 0);
  const percentage = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;

  return (
    <div className="w-[794px] min-h-[1123px] mx-auto bg-white text-black p-12 relative shadow-lg my-8 print:my-0 print:shadow-none">

      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-primary pb-6 mb-8">
        <div>
          <h1 className="text-3xl font-bold uppercase tracking-tight">{session.institution.name}</h1>
        </div>
      </div>

      <div className="text-center mb-8">
        <h2 className="text-xl font-bold uppercase underline underline-offset-4 mb-2">Academic Report Card</h2>
        <p className="text-sm font-medium">{exam.name} • {activeClass?.name || 'Class Unknown'}</p>
      </div>

      {/* Student Info */}
      <div className="grid grid-cols-2 gap-4 mb-8 text-sm p-4 border rounded-lg bg-gray-50">
        <div>
          <p><span className="font-bold text-gray-500 w-32 inline-block">Student Name:</span> {student.first_name} {student.last_name}</p>
          <p><span className="font-bold text-gray-500 w-32 inline-block">Admission No:</span> {student.admission_number || "—"}</p>
        </div>
        <div>
          <p><span className="font-bold text-gray-500 w-32 inline-block">Parent Phone:</span> {student.parent_phone || "—"}</p>
          <p><span className="font-bold text-gray-500 w-32 inline-block">DOB:</span> {student.date_of_birth ? formatDate(student.date_of_birth) : "—"}</p>
        </div>
      </div>

      {/* Marks Table */}
      <div className="mb-8">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-primary text-primary-foreground">
              <th className="border p-2 text-left">Subject</th>
              <th className="border p-2 text-center w-24">Max Marks</th>
              <th className="border p-2 text-center w-24">Pass Marks</th>
              <th className="border p-2 text-center w-24">Marks Obt.</th>
              <th className="border p-2 text-center w-24">Grade</th>
              <th className="border p-2 text-center w-32">Remarks</th>
            </tr>
          </thead>
          <tbody>
            {performance.length === 0 && (
              <tr>
                <td colSpan={6} className="border p-8 text-center text-gray-500">
                  No marks recorded for this examination yet.
                </td>
              </tr>
            )}
            {performance.map((p: any) => (
              <tr key={p.subject_id} className="even:bg-gray-50">
                <td className="border p-2 font-medium">{p.subject_name}</td>
                <td className="border p-2 text-center">{p.max_marks}</td>
                <td className="border p-2 text-center">{p.pass_marks}</td>
                <td className="border p-2 text-center font-bold">
                  {p.status === 'absent' ? 'ABS' : p.marks_obtained}
                </td>
                <td className="border p-2 text-center font-semibold">
                  {p.status === 'absent' ? '—' : p.grade}
                </td>
                <td className="border p-2 text-center text-xs">
                  {p.status === 'absent'
                    ? "Absent"
                    : (p.marks_obtained < p.pass_marks ? "Needs Improvement" : "Good")}
                </td>
              </tr>
            ))}
          </tbody>
          {performance.length > 0 && (
            <tfoot>
              <tr className="bg-gray-100 font-bold">
                <td className="border p-2 text-right">TOTAL</td>
                <td className="border p-2 text-center">{totalMax}</td>
                <td className="border p-2 text-center"></td>
                <td className="border p-2 text-center">{totalObtained}</td>
                <td colSpan={2} className="border p-2 text-center">
                  Percentage: {percentage.toFixed(2)}%
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="grid grid-cols-2 gap-8 mt-24 pt-8 border-t text-center text-sm font-medium">
        <div>
          <div className="w-48 mx-auto border-b border-black mb-2"></div>
          Class Teacher Signature
        </div>
        <div>
          <div className="w-48 mx-auto border-b border-black mb-2"></div>
          Principal Signature
        </div>
      </div>

      <div className="absolute bottom-12 left-0 right-0 text-center text-xs text-gray-400 print:bottom-4">
        Generated by EduOS AI on {new Date().toLocaleDateString()}
      </div>

      {/* Floating Print Button (hidden in print media) */}
      <div className="fixed bottom-8 right-8 print:hidden">
        <button
          onClick={() => window.print()}
          className="bg-primary text-primary-foreground px-6 py-3 rounded-full shadow-xl font-bold flex items-center gap-2 hover:bg-primary/90 transition-transform active:scale-95"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect width="12" height="8" x="6" y="14"></rect></svg>
          Print Report Card
        </button>
      </div>
    </div>
  );
}
