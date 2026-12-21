import React from "react";
import type { Metadata } from "next";
import { ContactView } from "@/views/ContactView";

export const metadata: Metadata = {
  title: "Contact Dr Diet | WhatsApp, Call or Email Us",
  description:
    "Get in touch with Dr Diet for orders, subscriptions, catering, franchise or feedback. Reach us on WhatsApp, phone or email — we reply fast.",
};

export default function ContactPage() {
  return <ContactView />;
}
