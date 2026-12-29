import "server-only";
import crypto from "node:crypto";
import type {
  PaymentGateway,
  PaymentOrderInput,
  PaymentOrderResult,
  VerifiedOrderStatus,
} from "@/integrations/payment/types";
import { getServerEnv } from "@/lib/config/env";

interface CashfreeOrderResponse {
  cf_order_id?: string | number;
  order_id: string;
  order_status: string;
  payment_session_id?: string;
  message?: string;
}

interface CashfreePaymentRecord {
  cf_payment_id?: string | number;
  payment_status?: string;
}

export function normalizeCashfreePhone(rawPhone?: string | null): string {
  const digits = (rawPhone ?? "").replace(/\D/g, "");
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return "9999999999";
}

export function mapCashfreeOrderStatus(orderStatus: string): "succeeded" | "failed" | "pending" | "timed_out" {
  const upper = orderStatus.toUpperCase();
  if (upper === "PAID") return "succeeded";
  if (upper === "EXPIRED") return "timed_out";
  if (upper === "TERMINATED" || upper === "CANCELLED" || upper === "FAILED") return "failed";
  return "pending";
}

export function verifyCashfreeWebhookHmac(params: {
  rawBody: string;
  signature: string;
  timestamp: string;
  secretKey: string;
}): boolean {
  if (!params.signature || !params.timestamp || !params.secretKey) return false;
  const signedPayload = `${params.timestamp}${params.rawBody}`;
  const expected = crypto
    .createHmac("sha256", params.secretKey)
    .update(signedPayload)
    .digest("base64");

  const sigBuf = Buffer.from(params.signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export class CashfreePaymentAdapter implements PaymentGateway {
  public readonly providerName = "cashfree" as const;

  private getConfig() {
    const env = getServerEnv();
    if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) {
      throw new Error("CASHFREE_APP_ID and CASHFREE_SECRET_KEY must be configured.");
    }
    const baseUrl =
      env.CASHFREE_ENV === "production"
        ? "https://api.cashfree.com/pg"
        : "https://sandbox.cashfree.com/pg";

    return {
      baseUrl,
      appId: env.CASHFREE_APP_ID,
      secretKey: env.CASHFREE_SECRET_KEY,
      apiVersion: env.CASHFREE_API_VERSION,
    };
  }

  async createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult> {
    const { baseUrl, appId, secretKey, apiVersion } = this.getConfig();
    // Cashfree expects order_amount in INR rupees (2 decimal places), converted only at gateway boundary
    const orderAmountInr = Number((input.amountPaise / 100).toFixed(2));
    const orderId = `drd_${input.checkoutId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40)}`;

    const body: Record<string, unknown> = {
      order_id: orderId,
      order_amount: orderAmountInr,
      order_currency: input.currency,
      customer_details: {
        customer_id: input.customer?.id ?? "drdiet_customer",
        customer_phone: normalizeCashfreePhone(input.customer?.phone),
        ...(input.customer?.email ? { customer_email: input.customer.email } : {}),
        ...(input.customer?.name ? { customer_name: input.customer.name } : {}),
      },
    };

    if (input.returnUrl || input.notifyUrl) {
      body.order_meta = {
        ...(input.returnUrl ? { return_url: input.returnUrl } : {}),
        ...(input.notifyUrl ? { notify_url: input.notifyUrl } : {}),
      };
    }

    const res = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": apiVersion,
        "x-client-id": appId,
        "x-client-secret": secretKey,
      },
      body: JSON.stringify(body),
    });

    const data = (await res.json()) as CashfreeOrderResponse;
    if (!res.ok || !data.order_id || !data.payment_session_id) {
      throw new Error(data.message ?? `Cashfree order creation failed (HTTP ${res.status}).`);
    }

    return {
      provider: "cashfree",
      providerOrderId: data.order_id,
      paymentSessionId: data.payment_session_id,
      status: "created",
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string, timestamp = ""): boolean {
    const { secretKey } = this.getConfig();
    return verifyCashfreeWebhookHmac({
      rawBody,
      signature,
      timestamp,
      secretKey,
    });
  }

  async fetchOrderStatus(providerOrderId: string): Promise<VerifiedOrderStatus> {
    const { baseUrl, appId, secretKey, apiVersion } = this.getConfig();
    const headers = {
      "Content-Type": "application/json",
      "x-api-version": apiVersion,
      "x-client-id": appId,
      "x-client-secret": secretKey,
    };

    const orderRes = await fetch(`${baseUrl}/orders/${encodeURIComponent(providerOrderId)}`, {
      method: "GET",
      headers,
    });

    const orderData = (await orderRes.json()) as CashfreeOrderResponse & Record<string, unknown>;
    if (!orderRes.ok || !orderData.order_id) {
      throw new Error(orderData.message ?? `Cashfree order lookup failed (HTTP ${orderRes.status}).`);
    }

    const status = mapCashfreeOrderStatus(orderData.order_status ?? "ACTIVE");
    let providerPaymentId = String(orderData.cf_order_id ?? orderData.order_id);

    if (status === "succeeded") {
      const paymentsRes = await fetch(
        `${baseUrl}/orders/${encodeURIComponent(providerOrderId)}/payments`,
        { method: "GET", headers }
      );
      if (paymentsRes.ok) {
        const payments = (await paymentsRes.json()) as CashfreePaymentRecord[];
        const paidRecord = Array.isArray(payments)
          ? payments.find((p) => (p.payment_status ?? "").toUpperCase() === "SUCCESS") ?? payments[0]
          : undefined;
        if (paidRecord?.cf_payment_id) {
          providerPaymentId = String(paidRecord.cf_payment_id);
        }
      }
    }

    return {
      providerOrderId: orderData.order_id,
      providerPaymentId,
      status,
      rawPayload: orderData,
    };
  }
}
