"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { BuddySharedMaterials } from "@/models/peers/buddy-materials.model";

export type LoadBuddyMaterials = (studentId: string) => Promise<BuddySharedMaterials>;

const BuddyMaterialsContext = createContext<LoadBuddyMaterials | null>(null);

export function BuddyMaterialsProvider({
  load,
  children,
}: {
  readonly load: LoadBuddyMaterials;
  readonly children: ReactNode;
}) {
  return <BuddyMaterialsContext.Provider value={load}>{children}</BuddyMaterialsContext.Provider>;
}

export function useBuddyMaterialsLoader(): LoadBuddyMaterials | null {
  return useContext(BuddyMaterialsContext);
}
