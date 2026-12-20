import { randomBytes, randomInt } from "crypto";

/**
 * Generates a strong one-time password for a newly created account.
 * The account is flagged with `must_change_password`, so the user is
 * sent to /change-password on first sign-in (see middleware).
 *
 * Never hard-code or derive passwords from ids, phone numbers or PINs.
 */
export function generateTemporaryPassword(length = 12): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const symbols = "!@#$%*";
  let out = "";
  for (let i = 0; i < length - 1; i++) out += alphabet[randomInt(alphabet.length)];
  // guarantee at least one symbol, inserted at a random position
  const pos = randomInt(out.length + 1);
  return out.slice(0, pos) + symbols[randomInt(symbols.length)] + out.slice(pos);
}

/** Metadata to attach to auth users created by staff on someone's behalf. */
export function newAccountMetadata(fullName: string) {
  return { full_name: fullName, must_change_password: true };
}

/** Digits only, so "+91 98765-43210" and "9876543210" match. */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Login email for a parent account. Scoped to the institution so the same
 * phone number at two schools gives two separate accounts (a shared
 * global identity let one school reset another school's parent).
 */
export function parentLoginEmail(phone: string, institutionId: string): string {
  return `parent.${normalizePhone(phone)}.${institutionId.replace(/-/g, "").slice(0, 12)}@parent.eduos.local`;
}

/** Login email for a student without their own email address. */
export function studentLoginEmail(studentNumber: string, institutionId: string): string {
  const safe = studentNumber.toLowerCase().replace(/[^a-z0-9]/g, "");
  const suffix = randomBytes(3).toString("hex");
  return `student.${safe}.${institutionId.replace(/-/g, "").slice(0, 8)}${suffix}@student.eduos.local`;
}
