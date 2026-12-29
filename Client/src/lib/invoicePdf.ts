export interface InvoiceLineItem {
  description: string;
  subDescription?: string;
  quantityLabel: string;
  unitRateLabel: string;
  amountLabel: string;
}

export interface InvoicePdfData {
  invoiceNumber: string;
  issueDate: string;
  statusLabel?: string;
  planName: string;
  durationLabel: string;
  startDate: string;
  paymentMethod: string;
  customerName?: string;
  deliveryAddress?: string;
  items: InvoiceLineItem[];
  subtotalLabel: string;
  couponCode?: string;
  couponDiscountLabel?: string;
  walletRedeemedLabel?: string;
  deliveryFeeLabel?: string;
  taxLabel?: string;
  totalPaidLabel: string;
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/₹/g, "Rs. ")
    .replace(/[–—]/g, "-")
    .replace(/[•·]/g, "-")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatInrForPdf(paise: number): string {
  const rupees = paise / 100;
  const formatted = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `Rs. ${formatted}`;
}

export { formatInrForPdf };

interface PdfCmdBuilder {
  cmds: string[];
  rect: (x: number, y: number, w: number, h: number, fillRgb?: string, strokeRgb?: string) => void;
  line: (x1: number, y1: number, x2: number, y2: number, strokeRgb?: string, width?: number) => void;
  text: (x: number, y: number, value: string, opts?: { font?: "F1" | "F2"; size?: number; rgb?: string }) => void;
  textRight: (rightX: number, y: number, value: string, opts?: { font?: "F1" | "F2"; size?: number; rgb?: string }) => void;
}

function estimateTextWidth(text: string, size: number, bold: boolean): number {
  const factor = bold ? 0.54 : 0.49;
  return text.length * size * factor;
}

function createBuilder(): PdfCmdBuilder {
  const cmds: string[] = [];
  return {
    cmds,
    rect(x, y, w, h, fillRgb, strokeRgb) {
      cmds.push("q");
      if (fillRgb) cmds.push(`${fillRgb} rg`);
      if (strokeRgb) cmds.push(`${strokeRgb} RG 0.75 w`);
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
      if (fillRgb && strokeRgb) cmds.push("B");
      else if (fillRgb) cmds.push("f");
      else cmds.push("S");
      cmds.push("Q");
    },
    line(x1, y1, x2, y2, strokeRgb = "0.88 0.85 0.77", width = 0.75) {
      cmds.push(`q ${strokeRgb} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
    },
    text(x, y, value, opts = {}) {
      const font = opts.font ?? "F1";
      const size = opts.size ?? 10;
      const rgb = opts.rgb ?? "0.10 0.09 0.09";
      const safe = sanitizePdfText(value);
      cmds.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${safe}) Tj ET`);
    },
    textRight(rightX, y, value, opts = {}) {
      const font = opts.font ?? "F1";
      const size = opts.size ?? 10;
      const safe = sanitizePdfText(value);
      const w = estimateTextWidth(safe, size, font === "F2");
      this.text(rightX - w, y, safe, opts);
    },
  };
}

/**
 * Generates a styled A4 PDF invoice binary using Dr. Diet brand colors.
 */
export function generateInvoicePdfBytes(data: InvoicePdfData): Uint8Array {
  const PAGE_W = 595.28;
  const MARGIN = 44;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const RIGHT_X = PAGE_W - MARGIN;

  const OLIVE = "0.255 0.298 0.235";
  const CREAM = "0.973 0.957 0.925";
  const CREAM_BORDER = "0.886 0.851 0.776";
  const LIME = "0.886 0.898 0.451";
  const CHARCOAL = "0.102 0.094 0.094";
  const MUTED = "0.482 0.482 0.482";
  const WHITE = "1 1 1";
  const SAGE_LIGHT = "0.82 0.86 0.80";
  const GREEN_TEXT = "0.086 0.396 0.204";

  const b = createBuilder();

  // Page background subtle top banner
  b.rect(0, 738, PAGE_W, 104, OLIVE);

  // Brand title
  b.text(MARGIN, 796, "DR. DIET", { font: "F2", size: 22, rgb: WHITE });
  b.text(MARGIN, 777, "Fresh Goal-Based Meal Subscriptions", { font: "F1", size: 10, rgb: SAGE_LIGHT });

  // Right header: INVOICE + PAID badge
  b.textRight(RIGHT_X, 798, "SUBSCRIPTION INVOICE", { font: "F2", size: 14, rgb: WHITE });
  const badgeText = (data.statusLabel ?? "PAID").toUpperCase();
  b.rect(RIGHT_X - 72, 768, 72, 20, LIME);
  b.text(RIGHT_X - 50, 774, badgeText, { font: "F2", size: 9.5, rgb: OLIVE });

  // Metadata card
  b.rect(MARGIN, 616, CONTENT_W, 102, CREAM, CREAM_BORDER);

  // Left metadata column
  b.text(MARGIN + 16, 696, "INVOICE DETAILS", { font: "F2", size: 8.5, rgb: MUTED });
  b.text(MARGIN + 16, 678, `Invoice / Order ID: ${data.invoiceNumber}`, { font: "F2", size: 10, rgb: CHARCOAL });
  b.text(MARGIN + 16, 661, `Issue Date: ${data.issueDate}`, { font: "F1", size: 9.5, rgb: CHARCOAL });
  b.text(MARGIN + 16, 644, `Payment Method: ${data.paymentMethod}`, { font: "F1", size: 9.5, rgb: CHARCOAL });
  if (data.customerName) {
    b.text(MARGIN + 16, 628, `Customer: ${data.customerName}`, { font: "F1", size: 9.5, rgb: CHARCOAL });
  }

  // Right metadata column
  const midX = MARGIN + CONTENT_W / 2 + 12;
  b.text(midX, 696, "SUBSCRIPTION SUMMARY", { font: "F2", size: 8.5, rgb: MUTED });
  b.text(midX, 678, `Plan: ${data.planName}`, { font: "F2", size: 10, rgb: CHARCOAL });
  b.text(midX, 661, `Duration: ${data.durationLabel}`, { font: "F1", size: 9.5, rgb: CHARCOAL });
  b.text(midX, 644, `Start Date: ${data.startDate}`, { font: "F1", size: 9.5, rgb: CHARCOAL });
  if (data.deliveryAddress) {
    const addr = data.deliveryAddress.length > 40
      ? `${data.deliveryAddress.slice(0, 37)}...`
      : data.deliveryAddress;
    b.text(midX, 628, `Address: ${addr}`, { font: "F1", size: 9, rgb: MUTED });
  }

  // Table header
  let curY = 568;
  b.rect(MARGIN, curY, CONTENT_W, 26, OLIVE);
  b.text(MARGIN + 14, curY + 9, "DESCRIPTION", { font: "F2", size: 9, rgb: WHITE });
  b.text(MARGIN + 258, curY + 9, "MEALS", { font: "F2", size: 9, rgb: WHITE });
  b.textRight(MARGIN + 408, curY + 9, "RATE", { font: "F2", size: 9, rgb: WHITE });
  b.textRight(RIGHT_X - 14, curY + 9, "AMOUNT", { font: "F2", size: 9, rgb: WHITE });

  curY -= 4;
  for (const item of data.items) {
    const rowH = item.subDescription ? 44 : 30;
    curY -= rowH;
    b.rect(MARGIN, curY, CONTENT_W, rowH, WHITE, CREAM_BORDER);
    b.text(MARGIN + 14, curY + rowH - 17, item.description, { font: "F2", size: 10, rgb: CHARCOAL });
    if (item.subDescription) {
      b.text(MARGIN + 14, curY + 10, item.subDescription, { font: "F1", size: 8.5, rgb: MUTED });
    }
    b.text(MARGIN + 258, curY + rowH - 17, item.quantityLabel, { font: "F1", size: 9.5, rgb: CHARCOAL });
    b.textRight(MARGIN + 408, curY + rowH - 17, item.unitRateLabel, { font: "F1", size: 9.5, rgb: CHARCOAL });
    b.textRight(RIGHT_X - 14, curY + rowH - 17, item.amountLabel, { font: "F2", size: 10, rgb: CHARCOAL });
  }

  // Totals breakdown
  curY -= 24;
  const labelX = MARGIN + 258;
  const valX = RIGHT_X - 14;

  const drawSummaryRow = (label: string, val: string, rgb = CHARCOAL, bold = false) => {
    b.text(labelX, curY, label, { font: bold ? "F2" : "F1", size: 9.5, rgb: MUTED });
    b.textRight(valX, curY, val, { font: bold ? "F2" : "F1", size: 9.5, rgb });
    curY -= 18;
  };

  drawSummaryRow("Subtotal", data.subtotalLabel);

  if (data.couponDiscountLabel) {
    const couponLabel = data.couponCode ? `Coupon (${data.couponCode})` : "Coupon Discount";
    drawSummaryRow(couponLabel, `- ${data.couponDiscountLabel}`, GREEN_TEXT);
  }
  if (data.walletRedeemedLabel) {
    drawSummaryRow("Wallet Credit Applied", `- ${data.walletRedeemedLabel}`, GREEN_TEXT);
  }

  drawSummaryRow("Delivery Fee", data.deliveryFeeLabel ?? "Rs. 0");
  drawSummaryRow("GST", data.taxLabel ?? "Rs. 0");

  curY -= 6;
  b.rect(MARGIN + 244, curY - 10, RIGHT_X - (MARGIN + 244), 30, CREAM, OLIVE);
  b.text(MARGIN + 258, curY + 1, "TOTAL PAID", { font: "F2", size: 11, rgb: OLIVE });
  b.textRight(valX, curY + 1, data.totalPaidLabel, { font: "F2", size: 12, rgb: OLIVE });

  // Notes section
  b.rect(MARGIN, 118, CONTENT_W, 82, CREAM, CREAM_BORDER);
  b.text(MARGIN + 16, 180, "SUBSCRIPTION NOTES", { font: "F2", size: 9, rgb: OLIVE });
  b.text(MARGIN + 16, 162, "- Swap or edit meals up to 6 hours before dispatch.", { font: "F1", size: 9, rgb: CHARCOAL });
  b.text(MARGIN + 16, 146, "- Pause or skip deliveries anytime from your Dr. Diet profile.", { font: "F1", size: 9, rgb: CHARCOAL });
  b.text(MARGIN + 16, 130, "- This is a computer-generated invoice and requires no signature.", { font: "F1", size: 9, rgb: MUTED });

  // Footer
  b.line(MARGIN, 68, RIGHT_X, 68, CREAM_BORDER, 0.75);
  b.text(MARGIN, 50, "Dr. Diet Nutrition  |  Fresh Goal-Based Meal Plans", { font: "F1", size: 8.5, rgb: MUTED });
  b.textRight(RIGHT_X, 50, "All amounts in INR  |  support@drdiet.in", { font: "F1", size: 8.5, rgb: MUTED });

  const streamContent = b.cmds.join("\n");
  const encoder = new TextEncoder();
  const streamByteLen = encoder.encode(streamContent).length;

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const header = "%PDF-1.4\n";
  const parts: string[] = [header];
  const offsets: number[] = [0];
  let currentByteOffset = encoder.encode(header).length;

  for (const obj of objects) {
    offsets.push(currentByteOffset);
    parts.push(obj);
    currentByteOffset += encoder.encode(obj).length;
  }

  const xrefOffset = currentByteOffset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  parts.push(xref, trailer);
  return encoder.encode(parts.join(""));
}

/**
 * Triggers a browser download of the generated A4 PDF invoice.
 */
export function downloadInvoicePdf(data: InvoicePdfData, filename: string): void {
  const bytes = generateInvoicePdfBytes(data);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
