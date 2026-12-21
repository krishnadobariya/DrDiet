import React from "react";
  import type { Metadata } from "next";
import { AboutView } from "@/views/AboutView";

export const metadata: Metadata = {
  title: "About Dr Diet | Our Story, Mission & Journey",
  description:
    "From a 10x8 room in Chandigarh to 17 outlets across 6 cities. Learn how Dr Diet is making calorie-counted, high-protein Indian food accessible every day.",
};

export default function AboutPage() {
  return <AboutView />;
}
