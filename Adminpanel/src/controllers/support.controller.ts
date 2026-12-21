import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  createSupportTicketInDb,
  moderateReviewInDb,
  sendSupportMessageInDb,
  updateSupportTicketInDb,
} from "@/models/support.model";
import { getReviewsList, getSupportPageData } from "@/services/support.service";

const supportActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_ticket"),
    customerId: uuidLikeSchema,
    category: z.string().trim().min(1).max(80),
    priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
    subject: z.string().trim().min(1, "Subject is required").max(200),
    initialMessage: z.string().max(2000).default(""),
  }),
  z.object({
    action: z.literal("send_message"),
    ticketId: uuidLikeSchema,
    body: z.string().trim().min(1, "Message cannot be empty").max(4000),
    isInternalNote: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("update_ticket"),
    ticketId: uuidLikeSchema,
    status: z.enum(["open", "waiting_on_customer", "resolved"]),
    category: z.string().trim().min(1).max(80),
    priority: z.enum(["low", "normal", "high", "urgent"]),
  }),
]);

const moderateReviewSchema = z.object({
  reviewId: uuidLikeSchema,
  moderationStatus: z.enum(["approved", "rejected"]),
  reason: z.string().trim().min(1, "Reason is required").max(500).default("Moderated by admin"),
});

async function getOptionalAdminUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function handleGetSupport() {
  return getSupportPageData();
}

export async function handleSupportAction(body: unknown) {
  const parsed = supportActionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid support payload");
  }
  const adminId = await getOptionalAdminUserId();
  const payload = parsed.data;

  switch (payload.action) {
    case "create_ticket":
      return createSupportTicketInDb({ ...payload, adminId });
    case "send_message":
      return sendSupportMessageInDb({ ...payload, adminId });
    case "update_ticket":
      return updateSupportTicketInDb({ ...payload, adminId });
  }
}

export async function handleGetReviews() {
  return getReviewsList();
}

export async function handleModerateReview(body: unknown) {
  const parsed = moderateReviewSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid moderation payload");
  }
  const adminId = await getOptionalAdminUserId();
  return moderateReviewInDb({ ...parsed.data, adminId });
}
