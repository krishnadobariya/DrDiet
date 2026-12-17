import React from "react";
import { HomeView } from "@/views/HomeView";
import { LoginView } from "@/views/LoginView";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.next && params.next.startsWith("/") ? params.next : "/dashboard";

  return (
    <>
      <HomeView />
      <LoginView nextPath={nextPath} />
    </>
  );
}
