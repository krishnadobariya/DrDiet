"use client";

import React, { createContext, useContext } from "react";

export interface ShellOutlet {
  id: string;
  code: string;
  name: string;
}

interface AdminShellContextValue {
  selectedOutletId: string;
  setSelectedOutletId: (id: string) => void;
  outlets: ShellOutlet[];
  pendingCancellations: number;
  refreshShellMeta: () => Promise<void>;
}

const AdminShellContext = createContext<AdminShellContextValue>({
  selectedOutletId: "all",
  setSelectedOutletId: () => {},
  outlets: [],
  pendingCancellations: 0,
  refreshShellMeta: async () => {},
});

export function AdminShellProvider({
  value,
  children,
}: {
  value: AdminShellContextValue;
  children: React.ReactNode;
}) {
  return <AdminShellContext.Provider value={value}>{children}</AdminShellContext.Provider>;
}

export function useAdminShell() {
  return useContext(AdminShellContext);
}
