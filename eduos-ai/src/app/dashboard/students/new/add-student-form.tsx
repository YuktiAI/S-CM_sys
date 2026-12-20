"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createStudent } from "@/lib/actions/students";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2,
  CheckCircle2,
  User,
  BookOpen,
  Users,
  FileText,
  FileCheck,
  ChevronRight,
  ChevronLeft,
  UploadCloud,
  X,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionItem {
  id: string;
  name: string;
}

interface ClassItem {
  id: string;
  name: string;
  sections?: SectionItem[];
}

interface AcademicYearItem {
  id: string;
  name: string;
  is_current?: boolean;
}

export function AddStudentForm({
  classes,
  academicYears,
}: {
  classes: ClassItem[];
  academicYears: AcademicYearItem[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);

  // Controlled state across all 5 steps so values never drop and Step 5 shows a real review
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [address, setAddress] = useState("");
  const [previousSchool, setPreviousSchool] = useState("");
  const [previousClass, setPreviousClass] = useState("");

  const [parentName, setParentName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [createParentLogin, setCreateParentLogin] = useState(true);
  const [issuedCredentials, setIssuedCredentials] = useState<{
    studentId: string;
    accounts: { label: string; login: string; password: string }[];
  } | null>(null);
  const [occupation, setOccupation] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");

  const defaultYearId = academicYears.find((y) => y.is_current)?.id || academicYears[0]?.id || "";
  const [academicYearId, setAcademicYearId] = useState(defaultYearId);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [admissionNumber, setAdmissionNumber] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [admissionCategory, setAdmissionCategory] = useState("general");

  const [birthCertFile, setBirthCertFile] = useState<File | null>(null);
  const [tcFile, setTcFile] = useState<File | null>(null);
  const [entranceRemarks, setEntranceRemarks] = useState("");
  const [adminRemarks, setAdminRemarks] = useState("");

  const birthCertRef = useRef<HTMLInputElement>(null);
  const tcRef = useRef<HTMLInputElement>(null);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const selectedSection = selectedClass?.sections?.find((s) => s.id === sectionId);
  const selectedYear = academicYears.find((y) => y.id === academicYearId);

  function validateStep(currentStep: number): string | null {
    if (currentStep === 1) {
      if (!firstName.trim()) return "First Name is required.";
      if (!dateOfBirth) return "Date of Birth is required.";
      if (!gender) return "Gender is required.";
    }
    if (currentStep === 2) {
      if (!parentName.trim()) return "Primary Guardian Name is required.";
      if (!relationship) return "Guardian Relationship is required.";
      if (!parentPhone.trim() || parentPhone.trim().length < 7) {
        return "Valid Guardian Mobile Phone (at least 7 digits) is required.";
      }
    }
    if (currentStep === 3) {
      if (!studentNumber.trim()) return "Student ID is required.";
      if (!academicYearId) return "Academic Year is required.";
      if (!selectedClassId) return "Applying Class is required.";
      if (selectedClass?.sections && selectedClass.sections.length > 0 && !sectionId) {
        return "Please select a Section for the chosen class.";
      }
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(5, s + 1));
  }

  function handlePrev() {
    setError(null);
    setStep((s) => Math.max(1, s - 1));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step !== 5) {
      handleNext();
      return;
    }
    for (const s of [1, 2, 3]) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.set("first_name", firstName.trim());
      formData.set("last_name", lastName.trim());
      formData.set("date_of_birth", dateOfBirth);
      formData.set("gender", gender);
      if (bloodGroup.trim()) formData.set("blood_group", bloodGroup.trim());
      if (address.trim()) formData.set("address", address.trim());
      if (previousSchool.trim()) formData.set("previous_school", previousSchool.trim());
      if (previousClass.trim()) formData.set("previous_class", previousClass.trim());

      formData.set("parent_first_name", parentName.trim());
      formData.set("relationship", relationship);
      formData.set("parent_phone", parentPhone.trim());
      if (parentEmail.trim()) formData.set("parent_email", parentEmail.trim());
      if (createParentLogin) formData.set("create_parent_login", "1");
      if (occupation.trim()) formData.set("occupation", occupation.trim());
      if (emergencyContact.trim()) formData.set("emergency_contact", emergencyContact.trim());

      formData.set("student_number", studentNumber.trim());
      if (admissionNumber.trim()) formData.set("admission_number", admissionNumber.trim());
      formData.set("academic_year_id", academicYearId);
      formData.set("class_id", selectedClassId);
      if (sectionId) formData.set("section_id", sectionId);
      if (rollNumber.trim()) formData.set("roll_number", rollNumber.trim());
      formData.set("admission_category", admissionCategory);

      if (birthCertFile) formData.set("birth_certificate", birthCertFile);
      if (tcFile) formData.set("previous_tc", tcFile);
      if (entranceRemarks.trim()) formData.set("entrance_remarks", entranceRemarks.trim());
      if (adminRemarks.trim()) formData.set("admin_remarks", adminRemarks.trim());

      const res = await createStudent(formData);
      if (res.error) {
        setError(res.error);
        setLoading(false);
      } else if (res.studentId && res.credentials?.length) {
        // Show the one-time passwords once; they are not stored anywhere.
        setIssuedCredentials({ studentId: res.studentId, accounts: res.credentials });
        setLoading(false);
      } else {
        router.push(`/dashboard/students/${res.studentId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enroll student. Please check file sizes (max 5MB each) and try again.");
      setLoading(false);
    }
  }

  const STEPS = [
    { id: 1, title: "Student", icon: User, desc: "Personal info" },
    { id: 2, title: "Guardian", icon: Users, desc: "Family & portal" },
    { id: 3, title: "Academics", icon: BookOpen, desc: "Class & ID" },
    { id: 4, title: "Documents", icon: FileText, desc: "Uploads & notes" },
    { id: 5, title: "Review", icon: FileCheck, desc: "Final approval" },
  ];

  if (issuedCredentials) {
    return (
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Student enrolled</CardTitle>
          <CardDescription>
            Share these one-time passwords privately. They are shown only once and must be changed at first sign-in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {issuedCredentials.accounts.map((a) => (
            <div key={a.login} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm">
              <p className="font-semibold text-slate-900">{a.label}</p>
              <p className="text-slate-600">Login: <span className="font-mono">{a.login}</span></p>
              <p className="text-slate-600">Temporary password: <span className="font-mono">{a.password}</span></p>
            </div>
          ))}
          <Button onClick={() => router.push(`/dashboard/students/${issuedCredentials.studentId}`)}>
            Continue to student profile
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full">
      {/* Stepper Header */}
      <div className="mb-8 relative px-2">
        <div className="absolute top-5 left-8 right-8 h-0.5 bg-slate-200 z-0 hidden sm:block" />
        <div
          className="absolute top-5 left-8 h-0.5 bg-gradient-to-r from-indigo-600 to-blue-600 z-0 hidden sm:block transition-all duration-300"
          style={{ width: `calc(${((step - 1) / 4) * 100}% - 4rem)` }}
        />

        <div className="relative z-10 flex justify-between gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isActive = step === s.id;
            const isPast = step > s.id;

            return (
              <button
                key={s.id}
                type="button"
                disabled={!isPast}
                onClick={() => isPast && setStep(s.id)}
                className={cn(
                  "flex flex-col items-center gap-2 flex-1 sm:flex-none sm:w-24 focus:outline-none",
                  isPast ? "cursor-pointer" : "cursor-default"
                )}
              >
                <div
                  className={cn(
                    "size-10 rounded-full flex items-center justify-center transition-all duration-200 ring-4 ring-[#f8fafc]",
                    isActive
                      ? "bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/25"
                      : isPast
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-white border-2 border-slate-200 text-slate-400"
                  )}
                >
                  {isPast ? <CheckCircle2 className="size-5" /> : <Icon className="size-5" />}
                </div>
                <div className="text-center">
                  <p
                    className={cn(
                      "text-xs font-semibold transition-colors",
                      isActive ? "text-slate-900" : isPast ? "text-indigo-700" : "text-slate-400"
                    )}
                  >
                    {s.title}
                  </p>
                  <p className="text-[10px] text-slate-500 hidden sm:block">{s.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* STEP 1: Student Details */}
        {step === 1 && (
          <Card className="overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-indigo-600 to-blue-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-900">Student Information</CardTitle>
              <CardDescription>Fields marked with * are mandatory to proceed.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="first_name">
                    First Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="first_name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="John"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="last_name">Last Name</Label>
                  <Input
                    id="last_name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Doe"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="date_of_birth">
                    Date of Birth <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="date_of_birth"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Gender <span className="text-red-500">*</span>
                  </Label>
                  <Select value={gender} onValueChange={setGender}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="blood_group">Blood Group</Label>
                  <Input
                    id="blood_group"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    placeholder="e.g. O+"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">Residential Address</Label>
                <Input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Education St, City"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="previous_school">Previous School</Label>
                  <Input
                    id="previous_school"
                    value={previousSchool}
                    onChange={(e) => setPreviousSchool(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="previous_class">Previous Class</Label>
                  <Input
                    id="previous_class"
                    value={previousClass}
                    onChange={(e) => setPreviousClass(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 2: Parent / Guardian */}
        {step === 2 && (
          <Card className="overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-violet-600 to-indigo-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-900">Parent / Guardian Details</CardTitle>
              <CardDescription>Primary contact details and Parent Portal PIN login setup.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="parent_first_name">
                    Primary Guardian Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="parent_first_name"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Father / Mother / Guardian full name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Relationship <span className="text-red-500">*</span>
                  </Label>
                  <Select value={relationship} onValueChange={setRelationship}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select relationship" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="father">Father</SelectItem>
                      <SelectItem value="mother">Mother</SelectItem>
                      <SelectItem value="guardian">Legal Guardian</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="parent_phone">
                    Mobile Phone <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="parent_phone"
                    type="tel"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="create_parent_login">Parent Portal Login</Label>
                  <label className="flex h-10 items-center gap-2 text-sm text-slate-700">
                    <input
                      id="create_parent_login"
                      type="checkbox"
                      checked={createParentLogin}
                      onChange={(e) => setCreateParentLogin(e.target.checked)}
                    />
                    Create a login (a one-time password is shown after saving)
                  </label>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="parent_email">Email Address</Label>
                  <Input
                    id="parent_email"
                    type="email"
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    placeholder="parent@example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="occupation">Occupation</Label>
                  <Input
                    id="occupation"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="e.g. Engineer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emergency_contact">Emergency Alternate Phone</Label>
                  <Input
                    id="emergency_contact"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 3: Academics */}
        {step === 3 && (
          <Card className="overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-indigo-600 to-cyan-500" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-900">Academic &amp; Admission Placement</CardTitle>
              <CardDescription>Assign the student ID, academic year, class, and section.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="student_number">
                    Student ID <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="student_number"
                    value={studentNumber}
                    onChange={(e) => setStudentNumber(e.target.value)}
                    placeholder="e.g. STU-2026-010"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admission_number">Admission Number</Label>
                  <Input
                    id="admission_number"
                    value={admissionNumber}
                    onChange={(e) => setAdmissionNumber(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label>
                    Academic Year <span className="text-red-500">*</span>
                  </Label>
                  <Select value={academicYearId} onValueChange={setAcademicYearId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Year" />
                    </SelectTrigger>
                    <SelectContent>
                      {academicYears.map((ay) => (
                        <SelectItem key={ay.id} value={ay.id}>
                          {ay.name} {ay.is_current ? "(Current)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Applying Class <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={selectedClassId}
                    onValueChange={(val) => {
                      setSelectedClassId(val);
                      const cls = classes.find((c) => c.id === val);
                      setSectionId(cls?.sections?.[0]?.id || "");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label>
                    Section {selectedClass?.sections?.length ? <span className="text-red-500">*</span> : null}
                  </Label>
                  <Select
                    value={sectionId}
                    onValueChange={setSectionId}
                    disabled={!selectedClass || !selectedClass.sections?.length}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Section" />
                    </SelectTrigger>
                    <SelectContent>
                      {(selectedClass?.sections || []).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="roll_number">Roll Number</Label>
                  <Input
                    id="roll_number"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={admissionCategory} onValueChange={setAdmissionCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General</SelectItem>
                      <SelectItem value="management">Management Quota</SelectItem>
                      <SelectItem value="staff">Staff Child</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 4: Documents & Assessment */}
        {step === 4 && (
          <Card className="overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-amber-500 to-orange-500" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-900">Documents &amp; Assessment</CardTitle>
              <CardDescription>Attach optional verification proofs (uploaded to Supabase Storage) and entrance remarks.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <input
                    ref={birthCertRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => setBirthCertFile(e.target.files?.[0] || null)}
                  />
                  <div
                    onClick={() => birthCertRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 rounded-xl p-6 flex flex-col items-center justify-center bg-slate-50/60 text-slate-600 hover:bg-indigo-50/40 hover:border-indigo-300 transition-colors cursor-pointer text-center"
                  >
                    <UploadCloud className="size-8 mb-2 text-indigo-500" />
                    <p className="text-sm font-semibold">Birth Certificate</p>
                    {birthCertFile ? (
                      <div className="mt-2 flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                        <span className="truncate max-w-[160px]">{birthCertFile.name}</span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setBirthCertFile(null);
                          }}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 mt-0.5">Click to attach PDF or image</p>
                    )}
                  </div>
                </div>

                <div>
                  <input
                    ref={tcRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => setTcFile(e.target.files?.[0] || null)}
                  />
                  <div
                    onClick={() => tcRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 rounded-xl p-6 flex flex-col items-center justify-center bg-slate-50/60 text-slate-600 hover:bg-indigo-50/40 hover:border-indigo-300 transition-colors cursor-pointer text-center"
                  >
                    <UploadCloud className="size-8 mb-2 text-indigo-500" />
                    <p className="text-sm font-semibold">Previous School TC</p>
                    {tcFile ? (
                      <div className="mt-2 flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                        <span className="truncate max-w-[160px]">{tcFile.name}</span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setTcFile(null);
                          }}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 mt-0.5">Click to attach PDF or image</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="entrance_remarks">Entrance Test Score / Remarks</Label>
                <Input
                  id="entrance_remarks"
                  value={entranceRemarks}
                  onChange={(e) => setEntranceRemarks(e.target.value)}
                  placeholder="e.g. Scored 85% in Math assessment, recommended for Section A"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 5: Real Live Review & Approval */}
        {step === 5 && (
          <Card className="overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-500" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-900">Review &amp; Final Approval</CardTitle>
              <CardDescription>Verify all captured details before enrolling the student and provisioning accounts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Student</p>
                  <p className="font-semibold text-slate-900">
                    {firstName} {lastName}
                  </p>
                  <p className="text-slate-600">DOB: {dateOfBirth} • Gender: <span className="capitalize">{gender}</span></p>
                  {bloodGroup ? <p className="text-slate-600">Blood Group: {bloodGroup}</p> : null}
                  {address ? <p className="text-slate-600 truncate">Address: {address}</p> : null}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Guardian &amp; Portal</p>
                  <p className="font-semibold text-slate-900">
                    {parentName} (<span className="capitalize">{relationship}</span>)
                  </p>
                  <p className="text-slate-600">Phone: {parentPhone}</p>
                  <p className="text-slate-600">Parent Portal Login: {createParentLogin ? "Will be created" : "Not created"}</p>
                  {parentEmail ? <p className="text-slate-600">Email: {parentEmail}</p> : null}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Academic Placement</p>
                  <p className="font-semibold text-slate-900">ID: {studentNumber}</p>
                  <p className="text-slate-600">
                    Year: {selectedYear?.name || "—"} • Class: {selectedClass?.name || "—"}
                    {selectedSection ? ` - ${selectedSection.name}` : ""}
                  </p>
                  {rollNumber ? <p className="text-slate-600">Roll No: {rollNumber}</p> : null}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Documents</p>
                  <p className="text-slate-600">Birth Certificate: {birthCertFile ? birthCertFile.name : "Not attached"}</p>
                  <p className="text-slate-600">Previous TC: {tcFile ? tcFile.name : "Not attached"}</p>
                  {entranceRemarks ? <p className="text-slate-600">Remarks: {entranceRemarks}</p> : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin_remarks">Principal / Admin Remarks (Optional)</Label>
                <Input
                  id="admin_remarks"
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder="Approved by Principal..."
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation Buttons */}
        <div className="flex justify-between items-center pt-2">
          <Button
            variant="outline"
            type="button"
            onClick={() => (step === 1 ? router.back() : handlePrev())}
            className="w-28"
          >
            {step === 1 ? (
              "Cancel"
            ) : (
              <>
                <ChevronLeft className="size-4 mr-1" /> Back
              </>
            )}
          </Button>

          {step < 5 ? (
            <Button key="wizard-next-btn" type="button" variant="gradient" onClick={handleNext} className="w-32">
              Next <ChevronRight className="size-4 ml-1" />
            </Button>
          ) : (
            <Button
              key="wizard-submit-btn"
              type="submit"
              disabled={loading}
              className="w-44 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/20"
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
              {loading ? "Enrolling..." : "Approve & Enroll"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
