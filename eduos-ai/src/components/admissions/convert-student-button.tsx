"use client";

import { useState } from "react";
import { convertEnquiryToStudent } from "@/lib/actions/admissions";
import { Button } from "@/components/ui/button";
import { Loader2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";

export function ConvertStudentButton({ enquiryId }: { enquiryId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleConvert() {
    setLoading(true);
    const res = await convertEnquiryToStudent(enquiryId);
    if (res.error) {
      alert(res.error);
      setLoading(false);
    } else {
      if (res.credentials?.length) {
        // Shown once; the student must change it at first sign-in.
        alert(
          "Student enrolled. Share these one-time credentials privately:\n\n" +
            res.credentials.map((c) => `${c.label}\nLogin: ${c.login}\nTemporary password: ${c.password}`).join("\n\n")
        );
      }
      router.push(`/dashboard/students/${res.studentId}`);
    }
  }

  return (
    <Button 
      size="sm" 
      variant="default" 
      className="w-full text-[10px] h-7 mt-2"
      onClick={handleConvert}
      disabled={loading}
    >
      {loading ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <UserPlus className="mr-1 h-3 w-3" />}
      Enroll Student
    </Button>
  );
}
