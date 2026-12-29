import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  mapCashfreeOrderStatus,
  normalizeCashfreePhone,
  verifyCashfreeWebhookHmac,
} from "@/integrations/payment/cashfreePayment.adapter";

describe("Cashfree payment adapter helpers", () => {
  it("verifies Cashfree HMAC-SHA256 webhook signatures and rejects tampered payloads", () => {
    const secretKey = "cfsk_test_secret_123456";
    const timestamp = "1735000000";
    const rawBody = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: { order: { order_id: "drd_chk_123" }, payment: { cf_payment_id: 987654, payment_status: "SUCCESS" } },
    });

    const signature = crypto
      .createHmac("sha256", secretKey)
      .update(`${timestamp}${rawBody}`)
      .digest("base64");

    expect(
      verifyCashfreeWebhookHmac({ rawBody, signature, timestamp, secretKey })
    ).toBe(true);

    expect(
      verifyCashfreeWebhookHmac({ rawBody, signature: "invalid_sig", timestamp, secretKey })
    ).toBe(false);

    expect(
      verifyCashfreeWebhookHmac({ rawBody, signature, timestamp: "1735000001", secretKey })
    ).toBe(false);
  });

  it("maps Cashfree order statuses to internal statuses", () => {
    expect(mapCashfreeOrderStatus("PAID")).toBe("succeeded");
    expect(mapCashfreeOrderStatus("EXPIRED")).toBe("timed_out");
    expect(mapCashfreeOrderStatus("TERMINATED")).toBe("failed");
    expect(mapCashfreeOrderStatus("CANCELLED")).toBe("failed");
    expect(mapCashfreeOrderStatus("ACTIVE")).toBe("pending");
  });

  it("normalizes Indian phone numbers to 10 digits with fallback", () => {
    expect(normalizeCashfreePhone("+91 98765-43210")).toBe("9876543210");
    expect(normalizeCashfreePhone("9876543210")).toBe("9876543210");
    expect(normalizeCashfreePhone("")).toBe("9999999999");
  });
});
