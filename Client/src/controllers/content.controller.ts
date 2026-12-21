import "server-only";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors";
import {
  adminReplyTicketSchema,
  adminUpdateCmsSchema,
  adminUpsertFaqSchema,
  createPaymentMethodSchema,
  createSupportTicketSchema,
} from "@/models/content.model";
import { uuidLikeSchema } from "@/models/engagement.model";
import { ContentService } from "@/services/content.service";

export const ContentController = {
  async createTicket(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = createSupportTicketSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid ticket.");
      }
      const ticket = await ContentService.createTicket(user.id, parsed.data);
      return { status: 201, body: { ok: true, data: ticket } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async listMyTickets() {
    try {
      const user = await requireAuthenticatedUser();
      const tickets = await ContentService.listCustomerTickets(user.id);
      return { status: 200, body: { ok: true, data: { tickets } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminListFaqs() {
    try {
      const user = await requireAuthenticatedUser();
      const faqs = await ContentService.listAllFaqsAdmin(user.id);
      return { status: 200, body: { ok: true, data: { faqs } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminUpsertFaq(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = adminUpsertFaqSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid FAQ.");
      }
      await ContentService.upsertFaqAdmin(user.id, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async listMyPaymentMethods() {
    try {
      const user = await requireAuthenticatedUser();
      const methods = await ContentService.listCustomerPaymentMethods(user.id);
      return { status: 200, body: { ok: true, data: { methods } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async addMyPaymentMethod(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = createPaymentMethodSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid payment method.");
      }
      const method = await ContentService.addCustomerPaymentMethod(user.id, parsed.data.label);
      return { status: 201, body: { ok: true, data: method } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async setDefaultMyPaymentMethod(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = uuidLikeSchema.safeParse((rawBody as { id?: unknown } | null)?.id);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid payment method ID.");
      }
      await ContentService.setDefaultPaymentMethod(user.id, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async removeMyPaymentMethod(methodId: string | null) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = uuidLikeSchema.safeParse(methodId);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid payment method ID.");
      }
      await ContentService.removeCustomerPaymentMethod(user.id, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminListTickets() {
    try {
      const user = await requireAuthenticatedUser();
      const tickets = await ContentService.listTicketsAdmin(user.id);
      return { status: 200, body: { ok: true, data: { tickets } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminReplyTicket(rawId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const id = uuidLikeSchema.safeParse(rawId);
      if (!id.success) throw new AppError("VALIDATION_ERROR", "Invalid ticket ID.");
      const parsed = adminReplyTicketSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid reply.");
      }
      await ContentService.replyTicketAdmin(user.id, id.data, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminUpdateCms(slug: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = adminUpdateCmsSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid CMS payload.");
      }
      await ContentService.updateCmsDocumentAdmin(user.id, slug, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
