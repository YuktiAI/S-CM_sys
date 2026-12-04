import { z } from "zod";

const relaxedUuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

export const recordPaymentSchema = z.object({
  invoiceId: relaxedUuid,
  studentId: relaxedUuid,
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  paymentMethod: z.enum(["cash", "card", "upi", "bank_transfer", "cheque", "online_gateway", "online"]),
});
