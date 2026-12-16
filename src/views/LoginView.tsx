"use client";

import React from "react";
import { MobileLoginModal } from "@/components/MobileLoginModal";
import { useRouter } from "next/navigation";

export function LoginView({ nextPath = "/dashboard" }: { nextPath?: string }) {
  const router = useRouter();
  return (
    <MobileLoginModal
      open={true}
      onClose={() => router.push("/")}
      nextPath={nextPath}
    />
  );
}
