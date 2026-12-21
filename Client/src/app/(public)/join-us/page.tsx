import React from "react";
import type { Metadata } from "next";
import { JoinUsView } from "@/views/JoinUsView";

export const metadata: Metadata = {
  title: "Franchise, Catering & Careers | Join Dr Diet",
  description:
    "Partner with Dr Diet — own a franchise, cater healthy meals for your team or workplace, or join our team. Explore opportunities and apply.",
};

export default function JoinUsPage() {
  return <JoinUsView />;
}
