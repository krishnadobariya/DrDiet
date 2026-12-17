"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { CmsDocumentItem } from "@/models/content.model";

interface TermsViewProps {
  terms: CmsDocumentItem;
  privacy: CmsDocumentItem;
}

export function TermsView({ terms, privacy }: TermsViewProps) {
  const [tab, setTab] = useState<"terms" | "privacy">("terms");
  const activeDoc = tab === "terms" ? terms : privacy;

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Terms &amp; Privacy</span>
          </Link>
        </div>

        {/* Switcher */}
        <div className="grid grid-cols-2 rounded-full border border-[#ebe0c9] bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("terms")}
            className={`cursor-pointer rounded-full py-2 text-[13px] font-medium transition ${
              tab === "terms" ? "bg-[#414c3c] text-white" : "text-[#7b7b7b]"
            }`}
          >
            Terms of Use
          </button>
          <button
            type="button"
            onClick={() => setTab("privacy")}
            className={`cursor-pointer rounded-full py-2 text-[13px] font-medium transition ${
              tab === "privacy" ? "bg-[#414c3c] text-white" : "text-[#7b7b7b]"
            }`}
          >
            Privacy Policy
          </button>
        </div>

        <p className="text-[11px] text-[#7b7b7b]">Last updated: {activeDoc.updatedLabel}</p>

        <section className="space-y-4 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
          {activeDoc.sections.map((sec) => (
            <div key={sec.heading}>
              <h2 className="text-[14px] font-medium text-[#1a1818]">{sec.heading}</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">{sec.body}</p>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
