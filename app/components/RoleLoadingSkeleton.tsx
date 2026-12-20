import React from "react";

interface RoleLoadingSkeletonProps {
  role?: "admin" | "tenant";
  layout?: "table" | "chart" | "profile" | "dashboard";
  label?: string;
}

export function RoleLoadingSkeleton({
  role = "admin",
  layout = "table",
  label = "Memuat data...",
}: RoleLoadingSkeletonProps) {
  return (
    <div className="space-y-6 p-6 animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-warm-cream" />
          <div className="h-4 w-72 rounded-md bg-warm-cream" />
        </div>
        <div className="h-10 w-28 rounded-xl bg-warm-cream" />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-warm-border bg-soft-ivory p-5 space-y-3"
          >
            <div className="h-3.5 w-24 rounded bg-warm-cream" />
            <div className="h-8 w-32 rounded bg-warm-cream" />
          </div>
        ))}
      </div>

      {/* Main Content Area based on layout */}
      {layout === "chart" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5 space-y-4">
            <div className="h-5 w-40 rounded bg-warm-cream" />
            <div className="h-48 w-full rounded-xl bg-warm-cream" />
          </div>
          <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5 space-y-4">
            <div className="h-5 w-40 rounded bg-warm-cream" />
            <div className="h-48 w-full rounded-xl bg-warm-cream" />
          </div>
        </div>
      ) : layout === "profile" ? (
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-6 space-y-6">
          <div className="h-6 w-48 rounded bg-warm-cream" />
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 w-28 rounded bg-warm-cream" />
                <div className="h-11 w-full rounded-xl bg-warm-cream" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-36 rounded bg-warm-cream" />
            <div className="h-9 w-48 rounded-xl bg-warm-cream" />
          </div>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 w-full rounded-xl bg-warm-cream" />
            ))}
          </div>
        </div>
      )}

      <div className="text-center text-xs text-descriptive pt-2">
        {label}
      </div>
    </div>
  );
}
