type Role = "admin" | "tenant" | "buyer";
type Layout = "overview" | "table" | "chart" | "form" | "menu" | "profile";

interface RoleLoadingSkeletonProps {
  role: Role;
  layout: Layout;
  label: string;
}

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`loading-shimmer block rounded-lg ${className}`} />;
}

export function RoleLoadingSkeleton({ role, layout, label }: RoleLoadingSkeletonProps) {
  const rowCount = layout === "menu" ? 3 : layout === "table" ? 5 : 3;

  return (
    <section
      role="status"
      aria-label={`${label} sedang dimuat`}
      aria-busy="true"
      className="space-y-5"
    >
      <span className="sr-only">{label} sedang dimuat dari server.</span>
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-48" />
        <SkeletonBlock className="h-4 w-64 max-w-full" />
      </div>

      {(layout === "overview" || layout === "chart") && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={`${role}-metric-${index}`} className="space-y-3 rounded-2xl border border-warm-border bg-soft-ivory p-4">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="h-7 w-32 max-w-full" />
            </div>
          ))}
        </div>
      )}

      {layout === "chart" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }, (_, index) => (
            <div key={`${role}-chart-${index}`} className="flex h-56 items-end gap-3 rounded-2xl border border-warm-border bg-soft-ivory p-5">
              {Array.from({ length: 6 }, (_, bar) => (
                <SkeletonBlock key={`${role}-bar-${index}-${bar}`} className={`w-full ${["h-1/3", "h-2/3", "h-1/2", "h-4/5", "h-2/5", "h-3/5"][bar]}`} />
              ))}
            </div>
          ))}
        </div>
      )}

      {layout === "form" && (
        <div className="flex min-h-48 items-center justify-center rounded-2xl border border-warm-border bg-soft-ivory p-6">
          <div className="grid w-full max-w-md grid-cols-2 gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <SkeletonBlock key={`${role}-field-${index}`} className={`h-11 ${index === 3 ? "col-span-2" : ""}`} />
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {Array.from({ length: rowCount }, (_, index) => (
          <div key={`${role}-row-${index}`} className="flex items-center gap-3 rounded-2xl border border-warm-border bg-soft-ivory p-4">
            {layout === "menu" && <SkeletonBlock className="h-14 w-14 shrink-0 rounded-xl" />}
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-2/5" />
              <SkeletonBlock className="h-3 w-3/5" />
            </div>
            <SkeletonBlock className="h-8 w-16 shrink-0" />
          </div>
        ))}
      </div>
    </section>
  );
}
