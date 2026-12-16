import React from "react";
import { HomeView } from "@/views/HomeView";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  return <HomeView isLoggedIn={Boolean(user)} />;
}
