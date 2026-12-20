import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getStudentProfile } from "@/lib/data/students";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "@/components/print/print-button";

export const metadata = {
  title: "Print ID Card | EduOS",
};

export default async function PrintIdCardPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  const { id } = await params;
  const student = await getStudentProfile(session.institution.id, id);
  if (!student) redirect("/dashboard/students");

  const { institution } = session;

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-8 print:p-0 print:bg-white">
      <div className="w-[3.375in] h-[2.125in] bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden relative print:shadow-none print:border-none">
        
        {/* Top Branding Banner */}
        <div className="absolute top-0 left-0 right-0 h-16 bg-primary text-primary-foreground p-3 flex items-center gap-3">
          <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
            {institution.branding?.logo ? (
              <img src={institution.branding.logo} alt="Logo" className="w-8 h-8 object-contain" />
            ) : (
              <span className="text-primary font-bold text-xs">{institution.name.substring(0,2).toUpperCase()}</span>
            )}
          </div>
          <div className="flex-1">
            <h1 className="font-bold text-[10px] uppercase leading-tight line-clamp-2">{institution.name}</h1>
            <p className="text-[7px] opacity-90 truncate">{institution.website || "www.eduos.local"}</p>
          </div>
        </div>

        {/* Card Body */}
        <div className="absolute top-16 bottom-0 left-0 right-0 p-3 flex gap-3">
          {/* Photo */}
          <div className="w-20 flex-shrink-0 flex flex-col gap-1 items-center justify-center">
            <div className="w-16 h-20 bg-gray-100 rounded border border-gray-200 overflow-hidden shadow-sm">
              {student.photo_url ? (
                <img src={student.photo_url} alt="Student" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground text-xs">Photo</div>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 flex flex-col justify-center gap-1.5 pt-1">
            <div>
              <h2 className="font-bold text-sm leading-tight text-gray-900">{student.first_name} {student.last_name}</h2>
              <p className="text-[9px] text-gray-500 font-medium">STUDENT</p>
            </div>
            
            <div className="grid grid-cols-2 gap-x-1 gap-y-1 mt-1 text-[8px] text-gray-700">
              <div>
                <span className="font-semibold text-gray-900">ID:</span> {student.student_number}
              </div>
              <div>
                <span className="font-semibold text-gray-900">DOB:</span> {student.date_of_birth ? formatDate(student.date_of_birth) : "N/A"}
              </div>
              <div>
                <span className="font-semibold text-gray-900">Class:</span> {student.enrollment?.class?.name || "N/A"}
              </div>
              <div>
                <span className="font-semibold text-gray-900">Blood:</span> {student.blood_group || "N/A"}
              </div>
              <div className="col-span-2 truncate">
                <span className="font-semibold text-gray-900">Contact:</span> {student.parent_phone || "N/A"}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Banner */}
        <div className="absolute bottom-0 left-0 right-0 h-4 bg-gray-900 text-gray-300 text-[6px] flex items-center justify-center uppercase tracking-widest">
          Valid for Academic Year {student.enrollment?.academic_year_id || ""}
        </div>
      </div>
      
      {/* Print Button */}
      <PrintButton label="Print ID Card" />

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          @page { size: 3.375in 2.125in; margin: 0; }
          body { -webkit-print-color-adjust: exact; }
        }
      `}} />
    </div>
  );
}
