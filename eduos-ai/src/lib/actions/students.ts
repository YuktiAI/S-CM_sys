"use server";

import { revalidatePath } from "next/cache";
import { getCurrentContext, requireRole } from "@/lib/auth-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

export async function fetchStudents(filters?: any) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "teacher", "admission_officer"]);

    const adminClient = createAdminClient();

    let query = adminClient
      .from("students")
      .select(`
        *,
        student_enrollments (
          class_id,
          section_id,
          academic_year_id,
          enrollment_status,
          classes (name),
          sections (name),
          academic_years (name)
        ),
        student_parents (
          relationship,
          parents (
            id,
            first_name,
            last_name,
            phone,
            email
          )
        )
      `)
      .eq("institution_id", institutionId);

    // Filter by active academic year if no specific filter
    if (!filters?.academic_year_id) {
      const { data: activeYear } = await adminClient
        .from("academic_years")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("is_current", true)
        .single();

      if (activeYear) {
        query = query.eq("student_enrollments.academic_year_id", activeYear.id);
      }
    }

    if (filters?.class_id) {
      query = query.eq("student_enrollments.class_id", filters.class_id);
    }
    if (filters?.section_id) {
      query = query.eq("student_enrollments.section_id", filters.section_id);
    }
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    query = query.order("first_name", { ascending: true });

    const { data, error } = await query;
    if (error) throw error;

    return { data };
  } catch (error: any) {
    console.error("Failed to fetch students", error);
    return { error: error.message };
  }
}

export async function createStudent(formData: FormData) {
  let createdStudentAuthId: string | null = null;
  const adminClient = createAdminClient();

  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "admission_officer"]);

    const str = (a: string, b?: string) => {
      const val = formData.get(a) ?? (b ? formData.get(b) : null);
      return val ? String(val).trim() : "";
    };

    const firstName = str("first_name", "firstName");
    const lastName = str("last_name", "lastName");
    const studentNumber = str("student_number", "studentNumber");
    const admissionNumber = str("admission_number", "admissionNumber") || null;

    const classId = str("class_id", "classId") || null;
    const sectionId = str("section_id", "sectionId") || null;
    let academicYearId = str("academic_year_id", "academicYearId") || null;
    const rollNumber = str("roll_number", "rollNumber") || null;

    const parentPhone = str("parent_phone", "parentPhone");
    const parentFirstName = str("parent_first_name", "parentFirstName");
    const parentEmail = str("parent_email", "parentEmail") || null;
    const relationship = str("relationship") || "guardian";
    const parentPin = str("parent_pin");

    const dateOfBirth = str("date_of_birth", "dateOfBirth") || null;
    const gender = str("gender") || null;
    const bloodGroup = str("blood_group", "bloodGroup") || null;
    const address = str("address") || null;

    // Validate mandatory enrollment fields
    if (!firstName) return { error: "Student First Name is required." };
    if (!dateOfBirth) return { error: "Date of Birth is required." };
    if (!gender) return { error: "Gender is required." };
    if (!parentFirstName) return { error: "Primary Guardian Name is required." };
    if (!parentPhone || parentPhone.length < 7) return { error: "Valid Guardian Mobile Phone is required." };
    if (!studentNumber) return { error: "Student ID / Number is required." };
    if (!classId) return { error: "Applying Class is required." };
    if (parentPin && !/^\d{4}$/.test(parentPin)) {
      return { error: "Parent Portal PIN must be exactly 4 digits." };
    }

    // 1. Create or find Parent (and optional Parent Portal Auth user)
    let parentId: string | null = null;
    const { data: existingParent } = await adminClient
      .from("parents")
      .select("id, user_id")
      .eq("institution_id", institutionId)
      .eq("phone", parentPhone)
      .maybeSingle();

    if (existingParent) {
      parentId = existingParent.id;
    } else {
      let parentUserId: string | null = null;
      if (parentPin) {
        const parentLoginEmail = `${parentPhone}@parent.local`;
        const { data: pAuth } = await adminClient.auth.admin.createUser({
          email: parentLoginEmail,
          password: `${parentPin}000`,
          email_confirm: true,
          user_metadata: { full_name: parentFirstName },
        });
        if (pAuth?.user) {
          parentUserId = pAuth.user.id;
          await adminClient.from("app_users").upsert({
            id: parentUserId,
            institution_id: institutionId,
            full_name: parentFirstName,
            email: parentLoginEmail,
            phone: parentPhone,
            role: "parent",
            status: "active",
          });
        }
      }

      const { data: newParent, error: parentError } = await adminClient
        .from("parents")
        .insert({
          institution_id: institutionId,
          user_id: parentUserId,
          first_name: parentFirstName,
          phone: parentPhone,
          email: parentEmail,
        })
        .select("id")
        .single();
      if (parentError) throw parentError;
      parentId = newParent.id;
    }

    // 2. Create Supabase Auth User for Student
    const password = "password123";
    const email = str("email") || `student_${studentNumber}@eduos.local`;

    const { data: newAuth, error: authError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `${firstName} ${lastName || ""}`.trim() },
    });

    if (authError) throw authError;
    const userId = newAuth.user.id;
    createdStudentAuthId = userId;

    // 3. Create app_users record
    await adminClient.from("app_users").insert({
      id: userId,
      institution_id: institutionId,
      full_name: `${firstName} ${lastName || ""}`.trim(),
      email,
      phone: parentPhone,
      role: "student",
      status: "active",
    });

    // 4. Create Student
    const { data: newStudent, error: studentError } = await adminClient
      .from("students")
      .insert({
        institution_id: institutionId,
        user_id: userId,
        first_name: firstName,
        last_name: lastName,
        student_number: studentNumber,
        admission_number: admissionNumber,
        parent_phone: parentPhone,
        date_of_birth: dateOfBirth,
        gender,
        blood_group: bloodGroup,
        address,
      })
      .select("id")
      .single();

    if (studentError) throw studentError;
    const studentId = newStudent.id;

    // 5. Link Student to Parent
    if (parentId) {
      await adminClient.from("student_parents").insert({
        institution_id: institutionId,
        student_id: studentId,
        parent_id: parentId,
        relationship,
        is_primary: true,
      });
    }

    // 6. Enroll Student
    if (!academicYearId) {
      const { data: acYear } = await adminClient
        .from("academic_years")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("is_current", true)
        .maybeSingle();
      if (acYear) academicYearId = acYear.id;
    }
    if (academicYearId) {
      const { error: enrollError } = await adminClient.from("student_enrollments").insert({
        institution_id: institutionId,
        student_id: studentId,
        academic_year_id: academicYearId,
        class_id: classId,
        section_id: sectionId,
        roll_number: rollNumber,
        enrollment_status: "enrolled",
      });

      if (enrollError) throw enrollError;
    }

    // 7. Upload optional documents to Supabase Storage (eduos_documents)
    for (const docKey of ["birth_certificate", "previous_tc"] as const) {
      const file = formData.get(docKey);
      if (file instanceof File && file.size > 0) {
        const ext = file.name.split(".").pop() || "pdf";
        const path = `students/${institutionId}/${studentId}/${docKey}_${Date.now()}.${ext}`;
        const bytes = await file.arrayBuffer();
        await adminClient.storage.from("eduos_documents").upload(path, bytes, {
          contentType: file.type || "application/octet-stream",
          upsert: true,
        });
      }
    }

    revalidatePath("/dashboard/students");
    return { success: true, studentId };
  } catch (error: any) {
    if (createdStudentAuthId) {
      await adminClient.auth.admin.deleteUser(createdStudentAuthId).catch(() => null);
    }
    console.error("Failed to create student", error);

    if (error.message?.includes("students_institution_id_student_number_key")) {
      return { error: "A student with this Student ID is already enrolled. Please use a unique Student ID." };
    }
    if (error.message?.includes("already been registered") || error.message?.includes("User already registered")) {
      return { error: "This email address is already in use (or the auto-generated email from the Student ID conflicted). Please provide a unique Email Address." };
    }

    return { error: error.message || "An unexpected error occurred while enrolling the student." };
  }
}

export async function updateStudentParentAuth(studentId: string, formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);

    const parentPhone = String(formData.get("phone"));
    const parentPin = String(formData.get("pin"));

    const adminClient = createAdminClient();

    // 1. Create or Update the Parent Auth User
    const dummyEmail = `${parentPhone}@parent.local`;
    const dummyPassword = `${parentPin}000`; // Min 6 chars

    // Check if auth user exists
    const { data: existingUsers } = await adminClient.auth.admin.listUsers();
    let authUser = existingUsers.users.find((u: any) => u.email === dummyEmail);

    if (!authUser) {
      const { data: newAuth, error: authError } = await adminClient.auth.admin.createUser({
        email: dummyEmail,
        password: dummyPassword,
        email_confirm: true,
        user_metadata: { full_name: `Parent of Student ${studentId}` }
      });
      if (authError) throw authError;
      authUser = newAuth.user;

      // Create app_users record
      await adminClient.from("app_users").insert({
        id: authUser.id,
        institution_id: institutionId,
        full_name: `Parent of Student ${studentId}`,
        email: dummyEmail,
        role: "parent",
        status: "active",
      });

      // Create parents record
      const { data: parentRecord, error: pError } = await adminClient.from("parents").insert({
        institution_id: institutionId,
        user_id: authUser.id,
        phone: parentPhone,
        email: dummyEmail,
        first_name: "Parent",
        last_name: "User",
      }).select("id").single();

      if (pError || !parentRecord) throw new Error("Failed to create parent record: " + pError?.message);

      // Link student to parent
      await adminClient.from("student_parents").insert({
        institution_id: institutionId,
        student_id: studentId,
        parent_id: parentRecord.id,
        relationship: "guardian",
      });
    } else {
      // Just update password if they changed PIN
      await adminClient.auth.admin.updateUserById(authUser.id, { password: dummyPassword });
    }

    // 2. Update Students table
    const { error } = await adminClient
      .from("students")
      .update({
        parent_phone: parentPhone,
        parent_pin: parentPin,
      })
      .eq("institution_id", institutionId)
      .eq("id", studentId);

    if (error) {
      console.error("Failed to update parent auth", error);
      return { error: error.message };
    }

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function promoteStudents(
  sourceAcademicYearId: string,
  sourceClassId: string,
  targetAcademicYearId: string,
  targetClassId: string
) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);

    const adminClient = createAdminClient();

    // 1. Fetch current enrollments
    const { data: currentEnrollments, error: fetchError } = await adminClient
      .from("student_enrollments")
      .select("student_id")
      .eq("institution_id", institutionId)
      .eq("academic_year_id", sourceAcademicYearId)
      .eq("class_id", sourceClassId)
      .eq("enrollment_status", "enrolled");

    if (fetchError) throw fetchError;
    if (!currentEnrollments || currentEnrollments.length === 0) {
      return { error: "No active students found in the source class for this academic year." };
    }

    // 2. Map to new enrollments
    const newEnrollments = currentEnrollments.map((enr: any) => ({
      institution_id: institutionId,
      student_id: enr.student_id,
      academic_year_id: targetAcademicYearId,
      class_id: targetClassId,
      enrollment_status: "enrolled"
    }));

    // 3. Insert new enrollments
    const { error: insertError } = await adminClient
      .from("student_enrollments")
      .insert(newEnrollments);

    if (insertError) {
      if (insertError.code === "23505") {
        return { error: "Some students are already enrolled in the target academic year." };
      }
      throw insertError;
    }

    // 4. Update old enrollments to 'promoted'
    await adminClient
      .from("student_enrollments")
      .update({ enrollment_status: "promoted" })
      .eq("institution_id", institutionId)
      .eq("academic_year_id", sourceAcademicYearId)
      .eq("class_id", sourceClassId)
      .eq("enrollment_status", "enrolled");

    revalidatePath("/dashboard/students");
    revalidatePath("/dashboard/setup");

    return { success: true, count: newEnrollments.length };
  } catch (error: any) {
    console.error("Promotion failed:", error);
    return { error: error.message };
  }
}

export async function addStudentDocument(institutionId: string, studentId: string, formData: FormData) {
  try {
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "admission_officer"]);

    const fileUrl = formData.get("file_url");
    if (!fileUrl) return { error: "No file URL provided" };

    const adminClient = createAdminClient();
    const { error } = await adminClient.from("student_documents").insert({
      institution_id: institutionId,
      student_id: studentId,
      document_type: "general",
      file_url: fileUrl as string,
      verification_status: "verified"
    });

    if (error) throw error;

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to add document:", error);
    return { error: error.message };
  }
}

export async function updateStudent(studentId: string, formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);

    const adminClient = createAdminClient();

    const firstName = String(formData.get("firstName"));
    const lastName = String(formData.get("lastName"));
    const gender = String(formData.get("gender")) || null;
    const dateOfBirth = String(formData.get("dateOfBirth")) || null;
    const bloodGroup = String(formData.get("bloodGroup")) || null;

    const { error } = await adminClient
      .from("students")
      .update({
        first_name: firstName,
        last_name: lastName,
        gender,
        date_of_birth: dateOfBirth,
        blood_group: bloodGroup,
      })
      .eq("institution_id", institutionId)
      .eq("id", studentId);

    if (error) {
      console.error("Failed to update student profile", error);
      return { error: error.message };
    }

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function importStudents(studentsData: any[]) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "admission_officer"]);

    if (!studentsData || studentsData.length === 0) return { error: "No data provided" };

    const adminClient = createAdminClient();

    let imported = 0;
    const errors: string[] = [];

    for (const data of studentsData) {
      try {
        const studentNumber = `STU${new Date().getFullYear()}${Math.floor(1000 + Math.random() * 9000)}`;

        let parentId = null;
        if (data.parent_phone) {
          const { data: existingParent } = await adminClient
            .from("parents")
            .select("id")
            .eq("institution_id", institutionId)
            .eq("phone", data.parent_phone)
            .single();

          if (existingParent) {
            parentId = existingParent.id;
          } else {
            const { data: newParent, error: parentError } = await adminClient
              .from("parents")
              .insert({
                institution_id: institutionId,
                first_name: data.parent_first_name || "Parent",
                phone: data.parent_phone,
              })
              .select("id")
              .single();
            if (parentError) throw parentError;
            parentId = newParent.id;
          }
        }

        const { data: newStudent, error: studentError } = await adminClient
          .from("students")
          .insert({
            institution_id: institutionId,
            first_name: data.first_name,
            last_name: data.last_name || "",
            student_number: studentNumber,
            parent_phone: data.parent_phone,
            status: "active",
          })
          .select("id")
          .single();

        if (studentError) throw studentError;
        const studentId = newStudent.id;

        if (parentId) {
          await adminClient.from("student_parents").insert({
            institution_id: institutionId,
            student_id: studentId,
            parent_id: parentId,
            relationship: "Parent",
            is_primary: true
          });
        }

        if (data.class_id && data.academic_year_id) {
          await adminClient.from("student_enrollments").insert({
            institution_id: institutionId,
            student_id: studentId,
            academic_year_id: data.academic_year_id,
            class_id: data.class_id,
            enrollment_status: "enrolled"
          });
        }
        imported++;
      } catch (err: any) {
        errors.push(`Failed to import ${data.first_name}: ${err.message}`);
      }
    }

    revalidatePath("/dashboard/students");
    return { success: true, imported, errors };
  } catch (error: any) {
    console.error("Bulk import failed", error);
    return { error: error.message };
  }
}

