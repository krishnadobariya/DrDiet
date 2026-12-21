import "server-only";
import type { z } from "zod";
import {
  ContentModel,
  type CmsDocumentItem,
  type PaymentHistoryItem,
  type PaymentMethodItem,
  type SupportFaqItem,
  type SupportTicketItem,
  type adminReplyTicketSchema,
  type adminUpdateCmsSchema,
  type adminUpsertFaqSchema,
  type createSupportTicketSchema,
} from "@/models/content.model";
import { requireStaffPermission } from "@/services/authorization.service";

export const ContentService = {
  async listActiveFaqs(): Promise<SupportFaqItem[]> {
    return ContentModel.listActiveFaqs();
  },

  async createTicket(
    customerId: string,
    input: z.infer<typeof createSupportTicketSchema>
  ): Promise<SupportTicketItem> {
    return ContentModel.createTicket(customerId, input);
  },

  async listCustomerTickets(customerId: string): Promise<SupportTicketItem[]> {
    return ContentModel.listCustomerTickets(customerId);
  },

  async getLegalDocuments(): Promise<{
    terms: CmsDocumentItem;
    privacy: CmsDocumentItem;
  }> {
    const [terms, privacy] = await Promise.all([
      ContentModel.getCmsDocument("terms_of_use"),
      ContentModel.getCmsDocument("privacy_policy"),
    ]);
    return { terms, privacy };
  },

  async listCustomerPaymentHistory(customerId: string): Promise<PaymentHistoryItem[]> {
    return ContentModel.listCustomerPaymentHistory(customerId);
  },

  async listCustomerPaymentMethods(customerId: string): Promise<PaymentMethodItem[]> {
    return ContentModel.listCustomerPaymentMethods(customerId);
  },

  async addCustomerPaymentMethod(customerId: string, label: string): Promise<PaymentMethodItem> {
    return ContentModel.addCustomerPaymentMethod(customerId, label);
  },

  async setDefaultPaymentMethod(customerId: string, methodId: string): Promise<void> {
    return ContentModel.setDefaultPaymentMethod(customerId, methodId);
  },

  async removeCustomerPaymentMethod(customerId: string, methodId: string): Promise<void> {
    return ContentModel.removeCustomerPaymentMethod(customerId, methodId);
  },

  async listAllFaqsAdmin(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "support_faq",
      entityId: "list",
    });
    return ContentModel.listAllFaqsAdmin();
  },

  async upsertFaqAdmin(
    actorUserId: string,
    input: z.infer<typeof adminUpsertFaqSchema>
  ) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "support_faq",
      entityId: input.id ?? "new",
    });
    await ContentModel.upsertFaqAdmin(input);
  },

  async listTicketsAdmin(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "cancellation.approve",
      entityType: "support_ticket",
      entityId: "list",
    });
    return ContentModel.listTicketsAdmin();
  },

  async replyTicketAdmin(
    actorUserId: string,
    ticketId: string,
    input: z.infer<typeof adminReplyTicketSchema>
  ) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "cancellation.approve",
      entityType: "support_ticket",
      entityId: ticketId,
    });
    await ContentModel.replyTicketAdmin(ticketId, input);
  },

  async updateCmsDocumentAdmin(
    actorUserId: string,
    slug: string,
    input: z.infer<typeof adminUpdateCmsSchema>
  ) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "cms_document",
      entityId: slug,
    });
    await ContentModel.updateCmsDocumentAdmin(slug, input);
  },
};
