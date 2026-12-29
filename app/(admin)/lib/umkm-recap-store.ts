"use client";

import { useSyncExternalStore } from "react";
import type { EventDay, UmkmRecap } from "@/lib/umkm-recap";

export interface UmkmRecapStoreState {
  isLoaded: boolean;
  recaps: UmkmRecap[];
  error: string | null;
}

const STORAGE_KEY = "growpath_umkm_recaps_v1";

const SERVER_SNAPSHOT: UmkmRecapStoreState = {
  isLoaded: false,
  recaps: [],
  error: null,
};

let snapshot: UmkmRecapStoreState = SERVER_SNAPSHOT;
let hydrated = false;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function persist(recaps: UmkmRecap[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recaps));
  } catch {
    // Abaikan error quota/storage pada mode privat.
  }
}

function readFromStorage(): UmkmRecap[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is UmkmRecap => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as Partial<UmkmRecap>;
      return (
        typeof candidate.id === "string" &&
        (candidate.eventDay === 1 || candidate.eventDay === 2) &&
        typeof candidate.tenantName === "string" &&
        typeof candidate.income === "number" &&
        typeof candidate.expense === "number"
      );
    });
  } catch {
    return [];
  }
}

/**
 * Muat ulang data rekap UMKM.
 * Saat endpoint backend siap, ganti isi fungsi ini dengan fetch API.
 */
export function loadUmkmRecaps() {
  if (typeof window === "undefined") return;
  hydrated = true;
  snapshot = {
    isLoaded: true,
    recaps: readFromStorage(),
    error: null,
  };
  emitChange();
}

function ensureHydrated() {
  if (hydrated || typeof window === "undefined") return;
  loadUmkmRecaps();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function useUmkmRecapStore(): UmkmRecapStoreState {
  if (typeof window !== "undefined" && !hydrated) {
    queueMicrotask(ensureHydrated);
  }
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export interface SaveUmkmRecapInput {
  eventDay: EventDay;
  tenantName: string;
  income: number;
  expense: number;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `umkm-${crypto.randomUUID()}`;
  }
  return `umkm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function addUmkmRecap(input: SaveUmkmRecapInput): Promise<UmkmRecap> {
  ensureHydrated();
  const now = new Date().toISOString();
  const created: UmkmRecap = {
    id: makeId(),
    eventDay: input.eventDay,
    tenantName: input.tenantName.trim(),
    income: input.income,
    expense: input.expense,
    createdAt: now,
    updatedAt: now,
  };
  const next = [created, ...snapshot.recaps];
  persist(next);
  snapshot = { ...snapshot, recaps: next, error: null };
  emitChange();
  return created;
}

export async function updateUmkmRecap(
  id: string,
  input: SaveUmkmRecapInput
): Promise<UmkmRecap | null> {
  ensureHydrated();
  const existing = snapshot.recaps.find((item) => item.id === id);
  if (!existing) return null;
  const updated: UmkmRecap = {
    ...existing,
    eventDay: input.eventDay,
    tenantName: input.tenantName.trim(),
    income: input.income,
    expense: input.expense,
    updatedAt: new Date().toISOString(),
  };
  const next = snapshot.recaps.map((item) => (item.id === id ? updated : item));
  persist(next);
  snapshot = { ...snapshot, recaps: next, error: null };
  emitChange();
  return updated;
}

export async function deleteUmkmRecap(id: string): Promise<boolean> {
  ensureHydrated();
  const next = snapshot.recaps.filter((item) => item.id !== id);
  if (next.length === snapshot.recaps.length) return false;
  persist(next);
  snapshot = { ...snapshot, recaps: next, error: null };
  emitChange();
  return true;
}
