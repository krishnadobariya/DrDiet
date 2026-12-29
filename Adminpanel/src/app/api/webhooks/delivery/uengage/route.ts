import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { processUengageCallbackInDb } from "@/models/delivery.model";

const uengageCallbackSchema = z.object({
  status: z.union([z.boolean(), z.string()]).optional(),
  data: z.object({
    taskId: z.string().min(1),
    rider_name: z.string().optional(),
    rider_contact: z.string().optional(),
    latitude: z.union([z.string(), z.number()]).optional(),
    longitude: z.union([z.string(), z.number()]).optional(),
    rto_reason: z.string().optional(),
  }),
  message: z.string().optional(),
  status_code: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const rawJson = await request.json().catch(() => null);
  const parsed = uengageCallbackSchema.safeParse(rawJson);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Bad Request",
        message: "The request was invalid or malformed.",
      },
      { status: 400 }
    );
  }

  const result = await processUengageCallbackInDb({
    taskId: parsed.data.data.taskId,
    statusCode: parsed.data.status_code,
    message: parsed.data.message,
    riderName: parsed.data.data.rider_name,
    riderContact: parsed.data.data.rider_contact,
    rtoReason: parsed.data.data.rto_reason,
    rawPayload: (rawJson ?? {}) as Record<string, unknown>,
  });

  if (!result.found) {
    return NextResponse.json(
      {
        error: "Not Found",
        message: "The requested resource was not found.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      status: "true",
      message: "Webhook Processed",
    },
    { status: 200 }
  );
}
