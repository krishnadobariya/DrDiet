export type NotificationChannel = "in_app" | "email" | "sms" | "whatsapp";

export interface NotificationPayload {
  recipientId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  idempotencyKey: string;
}

export interface NotificationProvider {
  send(payload: NotificationPayload): Promise<{ status: "sent" | "skipped_unapproved" | "failed" }>;
}
