const fs = require('fs');
const path = 'src/lib/actions/students.ts';
const content = fs.readFileSync(path, 'utf8');
const lines = content.split('\n');

// Find the line index where the last correct part of bulkImportStudents ends
// It should be around line 239 (before the catch block was messed up)
const goodLines = lines.slice(0, 247);

const appendedCode = `
      } catch (err: any) {
        errors.push(\`Failed to import \${data.first_name}: \${err.message}\`);
      }
    }

    const { revalidatePath } = require("next/cache");
    revalidatePath("/dashboard/students");
    return { success: true, imported, errors };
  } catch (error: any) {
    console.error("Bulk import failed", error);
    return { error: error.message };
  }
}

export async function updateStudentParentAuth(studentId: string, formData: FormData) {
  try {
    const { institutionId } = await require("../auth/context").getCurrentContext();
    const adminClient = require("../supabase/server").createAdminClient();

    const parentPhone = String(formData.get("phone"));
    const parentPin = String(formData.get("pin"));

    // 1. Create or Update the Parent Auth User
    const dummyEmail = \`\${parentPhone}@parent.local\`;
    const dummyPassword = \`\${parentPin}000\`; // Min 6 chars

    // Check if auth user exists
    const { data: existingUsers } = await adminClient.auth.admin.listUsers();
    let authUser = existingUsers.users.find((u: any) => u.email === dummyEmail);

    if (!authUser) {
      const { data: newAuth, error: authError } = await adminClient.auth.admin.createUser({
        email: dummyEmail,
        password: dummyPassword,
        email_confirm: true,
        user_metadata: { full_name: \`Parent of Student \${studentId}\` }
      });
      if (authError) throw authError;
      authUser = newAuth.user;

      // Create app_users record
      await adminClient.from("app_users").insert({
        id: authUser.id,
        institution_id: institutionId,
        full_name: \`Parent of Student \${studentId}\`,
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

    const { revalidatePath } = require("next/cache");
    revalidatePath(\`/dashboard/students/\${studentId}\`);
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
    const { institutionId } = await require("../auth/context").getCurrentContext();
    const adminClient = require("../supabase/server").createAdminClient();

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

    const { revalidatePath } = require("next/cache");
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
    const fileUrl = formData.get("file_url");
    if (!fileUrl) return { error: "No file URL provided" };

    const adminClient = require("../supabase/server").createAdminClient();
    const { error } = await adminClient.from("student_documents").insert({
      institution_id: institutionId,
      student_id: studentId,
      document_type: "general",
      file_url: fileUrl as string,
      verification_status: "verified"
    });

    if (error) throw error;

    const { revalidatePath } = require("next/cache");
    revalidatePath(\`/dashboard/students/\${studentId}\`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to add document:", error);
    return { error: error.message };
  }
}

export async function updateStudent(studentId: string, formData: FormData) {
  try {
    const { institutionId } = await require("../auth/context").getCurrentContext();
    const adminClient = require("../supabase/server").createAdminClient();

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

    const { revalidatePath } = require("next/cache");
    revalidatePath(\`/dashboard/students/\${studentId}\`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
`;

const finalContent = goodLines.join('\n') + appendedCode;
fs.writeFileSync(path, finalContent);
console.log("Successfully rebuilt students.ts");
