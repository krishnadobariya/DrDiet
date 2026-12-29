import { describe, expect, it } from "vitest";
import { formatInrForPdf, generateInvoicePdfBytes } from "@/lib/invoicePdf";

describe("Styled PDF invoice generator", () => {
  it("generates a valid PDF 1.4 binary with xref and invoice content", () => {
    const bytes = generateInvoicePdfBytes({
      invoiceNumber: "#DBB7F84C",
      issueDate: "24 Dec 2026",
      statusLabel: "PAID",
      planName: "Balanced Meal",
      durationLabel: "Monthly",
      startDate: "25 Dec 2026",
      paymentMethod: "UPI",
      deliveryAddress: "Home - Indiranagar, 560038",
      items: [
        {
          description: "Balanced Meal Subscription (Monthly)",
          subDescription: "1 meal/day, Mon-Fri, starts 25 Dec 2026",
          quantityLabel: "22 meals",
          unitRateLabel: formatInrForPdf(24000),
          amountLabel: formatInrForPdf(528000),
        },
      ],
      subtotalLabel: formatInrForPdf(528000),
      couponCode: "FIRSTMEAL",
      couponDiscountLabel: formatInrForPdf(20000),
      deliveryFeeLabel: "Rs. 0",
      taxLabel: "Rs. 0",
      totalPaidLabel: formatInrForPdf(508000),
    });

    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(text).toContain("DR. DIET");
    expect(text).toContain("#DBB7F84C");
    expect(text).toContain("FIRSTMEAL");
    expect(text).toContain("Rs. 5,080");
    expect(text).toContain("xref");
  });
});
