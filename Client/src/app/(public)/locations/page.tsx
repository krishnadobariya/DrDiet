import React from "react";
import type { Metadata } from "next";
import { LocationsView } from "@/views/LocationsView";

export const metadata: Metadata = {
  title: "Dr Diet Outlets & Locations | Delhi, Gurgaon, Noida, Chandigarh, Mohali & Bengaluru",
  description:
    "Find your nearest Dr Diet outlet. 17 outlets across 6 cities serving fresh, healthy, high-protein meals daily.",
};

export default function LocationsPage() {
  return <LocationsView />;
}
