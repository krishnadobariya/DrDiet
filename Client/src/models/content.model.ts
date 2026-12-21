import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(3, "Please enter a subject.").max(120),
  message: z.string().trim().min(5, "Please describe your issue.").max(800),
});

export const adminUpsertFaqSchema = z.object({
  id: z.string().uuid().optional(),
  question: z.string().trim().min(4).max(200),
  answer: z.string().trim().min(4).max(1000),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const adminReplyTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved"]),
  adminReply: z.string().trim().min(2).max(1000),
});

export const adminUpdateCmsSchema = z.object({
  title: z.string().trim().min(2).max(120),
  updatedLabel: z.string().trim().min(2).max(60),
  sections: z
    .array(
      z.object({
        heading: z.string().trim().min(1).max(120),
        body: z.string().trim().min(1).max(2000),
      })
    )
    .min(1),
});

export interface SupportFaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SupportTicketItem {
  id: string;
  customerId: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  adminReply: string | null;
  createdAt: string;
}

export interface CmsSection {
  heading: string;
  body: string;
}

export interface CmsDocumentItem {
  slug: string;
  title: string;
  updatedLabel: string;
  sections: CmsSection[];
}

export interface PaymentHistoryItem {
  id: string;
  title: string;
  subtitle: string;
  amountPaise: number;
  badge: "Paid" | "Refunded" | "Pending" | "Failed";
  badgeTone: "paid" | "refunded";
}

export interface PaymentMethodItem {
  id: string;
  title: string;
  sub: string;
  type: "upi" | "card";
  isDefault: boolean;
}

export const createPaymentMethodSchema = z.object({
  label: z.string().trim().min(3, "Enter a valid UPI ID or card label.").max(80),
});

const DEFAULT_FAQS: SupportFaqItem[] = [
  {
    id: "faq-1",
    question: "How do I change my delivery slot?",
    answer:
      "Open Manage Plan or My Meals and select a new delivery slot at least 6 hours before dispatch.",
    sortOrder: 1,
    isActive: true,
  },
  {
    id: "faq-2",
    question: "Can I get a refund for a missed meal?",
    answer:
      "Verified missed deliveries are credited to your Dr Diet Wallet. Check Wallet & Refunds for details.",
    sortOrder: 2,
    isActive: true,
  },
  {
    id: "faq-3",
    question: "How do I cancel my subscription?",
    answer:
      "Go to Manage Plan → Cancel subscription or Wallet & Refunds to submit a cancellation request for Admin approval.",
    sortOrder: 3,
    isActive: true,
  },
];

const DEFAULT_CMS: Record<string, CmsDocumentItem> = {
  terms_of_use: {
    slug: "terms_of_use",
    title: "Terms of Use",
    updatedLabel: "1 December 2026",
    sections: [
      {
        heading: "1. Subscriptions",
        body: "Plans cover scheduled meal deliveries based on your selected meal count, cuisine preferences, and delivery days.",
      },
      {
        heading: "2. Edits, skips & pauses",
        body: "Meal swaps, skips, and delivery slot changes must be completed at least 6 hours before your scheduled dispatch time.",
      },
      {
        heading: "3. Payments & refunds",
        body: "Payments are processed securely in INR. Approved refunds and referral credits are added to your Dr Diet Wallet.",
      },
      {
        heading: "4. Cancellations",
        body: "Subscription cancellations require Admin approval. Eligible unused meal value minus the ₹200 cancellation fee is credited to your wallet.",
      },
    ],
  },
  privacy_policy: {
    slug: "privacy_policy",
    title: "Privacy Policy",
    updatedLabel: "1 December 2026",
    sections: [
      {
        heading: "1. Data we collect",
        body: "We collect your name, phone number, delivery addresses, and dietary/allergen preferences to prepare and deliver your meals safely.",
      },
      {
        heading: "2. How we use your data",
        body: "Your preferences are used solely for meal recommendations, allergen filtering, kitchen preparation, and courier dispatch.",
      },
      {
        heading: "3. Data protection",
        body: "All customer records are protected with row-level security and encrypted transport. We never sell your personal information.",
      },
    ],
  },
};

export const ContentModel = {
  async listActiveFaqs(): Promise<SupportFaqItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("support_faqs")
      .select("id, question, answer, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) return DEFAULT_FAQS;
    return data.map((row) => ({
      id: row.id,
      question: row.question,
      answer: row.answer,
      sortOrder: row.sort_order,
      isActive: row.is_active,
    }));
  },

  async listAllFaqsAdmin(): Promise<SupportFaqItem[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("support_faqs")
      .select("id, question, answer, sort_order, is_active")
      .order("sort_order", { ascending: true });

    if (error || !data) return DEFAULT_FAQS;
    return data.map((row) => ({
      id: row.id,
      question: row.question,
      answer: row.answer,
      sortOrder: row.sort_order,
      isActive: row.is_active,
    }));
  },

  async upsertFaqAdmin(input: z.infer<typeof adminUpsertFaqSchema>): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("support_faqs").upsert({
      ...(input.id ? { id: input.id } : {}),
      question: input.question,
      answer: input.answer,
      sort_order: input.sortOrder,
      is_active: input.isActive,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  },

  async createTicket(
    customerId: string,
    input: z.infer<typeof createSupportTicketSchema>
  ): Promise<SupportTicketItem> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        customer_id: customerId,
        subject: input.subject,
        message: input.message,
      })
      .select("id, customer_id, subject, message, status, admin_reply, created_at")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Could not create support ticket.");
    }

    return {
      id: data.id,
      customerId: data.customer_id,
      subject: data.subject,
      message: data.message,
      status: data.status as SupportTicketItem["status"],
      adminReply: data.admin_reply,
      createdAt: data.created_at,
    };
  },

  async listCustomerTickets(customerId: string): Promise<SupportTicketItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("support_tickets")
      .select("id, customer_id, subject, message, status, admin_reply, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      subject: row.subject,
      message: row.message,
      status: row.status as SupportTicketItem["status"],
      adminReply: row.admin_reply,
      createdAt: row.created_at,
    }));
  },

  async listTicketsAdmin(): Promise<SupportTicketItem[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("support_tickets")
      .select("id, customer_id, subject, message, status, admin_reply, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      subject: row.subject,
      message: row.message,
      status: row.status as SupportTicketItem["status"],
      adminReply: row.admin_reply,
      createdAt: row.created_at,
    }));
  },

  async replyTicketAdmin(
    ticketId: string,
    input: z.infer<typeof adminReplyTicketSchema>
  ): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("support_tickets")
      .update({
        status: input.status,
        admin_reply: input.adminReply,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticketId);
    if (error) throw new Error(error.message);
  },

  async getCmsDocument(slug: string): Promise<CmsDocumentItem> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("cms_documents")
      .select("slug, title, updated_label, sections")
      .eq("slug", slug)
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_CMS[slug] ?? (DEFAULT_CMS.terms_of_use as CmsDocumentItem);
    }

    const sections = Array.isArray(data.sections)
      ? (data.sections as CmsSection[])
      : DEFAULT_CMS[slug]?.sections ?? [];

    return {
      slug: data.slug,
      title: data.title,
      updatedLabel: data.updated_label,
      sections,
    };
  },

  async updateCmsDocumentAdmin(
    slug: string,
    input: z.infer<typeof adminUpdateCmsSchema>
  ): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("cms_documents").upsert({
      slug,
      title: input.title,
      updated_label: input.updatedLabel,
      sections: input.sections,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  },

  async listCustomerPaymentHistory(customerId: string): Promise<PaymentHistoryItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("payment_attempts")
      .select("id, provider, amount_paise, status, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error || !data) return [];
    return data.map((row) => {
      const dateStr = new Date(row.created_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      const isPaid = row.status === "succeeded" || row.status === "captured";
      return {
        id: row.id,
        title: "Meal Subscription Payment",
        subtitle: `${dateStr} · ${String(row.provider ?? "Checkout").toUpperCase()}`,
        amountPaise: row.amount_paise,
        badge: isPaid ? "Paid" : row.status === "failed" ? "Failed" : "Pending",
        badgeTone: "paid",
      };
    });
  },

  async listCustomerPaymentMethods(customerId: string): Promise<PaymentMethodItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("customer_payment_methods")
      .select("id, method_type, label, sub_label, is_default")
      .eq("customer_id", customerId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id as string,
      title: row.label as string,
      sub: row.is_default ? "Default" : (row.sub_label as string) || "Saved",
      type: row.method_type === "upi" ? "upi" : "card",
      isDefault: Boolean(row.is_default),
    }));
  },

  async addCustomerPaymentMethod(customerId: string, label: string): Promise<PaymentMethodItem> {
    const supabase = await createSupabaseServerClient();
    const clean = label.trim();
    const methodType: "upi" | "card" = clean.includes("@") ? "upi" : "card";
    const { count } = await supabase
      .from("customer_payment_methods")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", customerId);

    const isDefault = (count ?? 0) === 0;
    const { data, error } = await supabase
      .from("customer_payment_methods")
      .insert({
        customer_id: customerId,
        method_type: methodType,
        label: clean,
        sub_label: isDefault ? "Default" : "Saved",
        is_default: isDefault,
      })
      .select("id, method_type, label, sub_label, is_default")
      .single();

    if (error || !data) throw new Error(error?.message ?? "Could not save payment method.");
    return {
      id: data.id as string,
      title: data.label as string,
      sub: data.is_default ? "Default" : (data.sub_label as string) || "Saved",
      type: data.method_type === "upi" ? "upi" : "card",
      isDefault: Boolean(data.is_default),
    };
  },

  async setDefaultPaymentMethod(customerId: string, methodId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("customer_payment_methods")
      .update({ is_default: false, sub_label: "Saved" })
      .eq("customer_id", customerId);

    const { error } = await supabase
      .from("customer_payment_methods")
      .update({ is_default: true, sub_label: "Default" })
      .eq("customer_id", customerId)
      .eq("id", methodId);

    if (error) throw new Error(error.message);
  },

  async removeCustomerPaymentMethod(customerId: string, methodId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("customer_payment_methods")
      .delete()
      .eq("customer_id", customerId)
      .eq("id", methodId);

    if (error) throw new Error(error.message);
  },
};
