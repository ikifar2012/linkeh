type RouteLoadingProps = {
  variant?: "page" | "dashboard" | "auth";
};

function Bar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-full bg-ink/10 motion-safe:animate-pulse ${className}`}
    />
  );
}

export function RouteLoading({ variant = "page" }: RouteLoadingProps) {
  const dashboard = variant === "dashboard";
  if (variant === "auth") {
    return (
      <main
        aria-label="Loading form"
        aria-busy="true"
        className="auth-screen flex min-h-[100svh] items-center justify-center px-6 py-12"
      >
        <section className="w-full max-w-md rounded-3xl border border-white/10 bg-surface/75 p-6 shadow-2xl shadow-black/25 sm:p-8">
          <Bar className="h-6 w-28" />
          <Bar className="mt-8 h-9 w-52 max-w-full rounded-md" />
          <Bar className="mt-3 h-4 w-full max-w-xs" />
          <div className="mt-8 space-y-5">
            <div className="space-y-2">
              <Bar className="h-3 w-20" />
              <Bar className="h-11 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Bar className="h-3 w-16" />
              <Bar className="h-11 w-full rounded-lg" />
            </div>
            <Bar className="h-11 w-full rounded-lg bg-ink/15" />
          </div>
        </section>
      </main>
    );
  }
  return (
    <main
      aria-label={dashboard ? "Loading creator studio" : "Loading page"}
      aria-busy="true"
      className={`mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8 ${dashboard ? "max-w-7xl" : "max-w-5xl"}`}
    >
      {dashboard ? (
        <>
          <div className="mb-6 flex items-end justify-between gap-4">
            <div className="space-y-3">
              <Bar className="h-4 w-28" />
              <Bar className="h-9 w-72 max-w-full rounded-md" />
            </div>
            <Bar className="hidden h-10 w-28 rounded-lg sm:block" />
          </div>
          <div className="grid overflow-hidden rounded-[1.75rem] bg-surface lg:grid-cols-[1.1fr_0.9fr]">
            <div className="flex min-h-56 flex-col justify-between gap-7 p-6 sm:p-9">
              <div>
                <Bar className="h-4 w-28" />
                <Bar className="mt-7 h-10 w-full max-w-sm rounded-md" />
                <Bar className="mt-3 h-4 w-full max-w-xs" />
              </div>
              <Bar className="h-10 w-36 rounded-lg" />
            </div>
            <div className="flex min-h-56 items-center justify-center bg-accent/10 p-6 sm:p-9">
              <div className="w-full max-w-sm rounded-2xl border border-line bg-canvas p-5">
                <Bar className="h-4 w-24" />
                <Bar className="mt-5 h-6 w-40" />
                <Bar className="mt-4 h-12 w-full rounded-xl" />
                <Bar className="mt-3 h-12 w-full rounded-xl" />
              </div>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Bar className="h-24 rounded-2xl border border-line bg-surface" />
            <Bar className="h-24 rounded-2xl border border-line bg-surface" />
            <Bar className="h-24 rounded-2xl border border-line bg-surface" />
          </div>
        </>
      ) : (
        <>
          <Bar className="h-4 w-28" />
          <Bar className="mt-3 h-9 w-64 max-w-full rounded-md" />
          <Bar className="mt-3 h-4 w-full max-w-xl" />
          <div className="mt-8 space-y-4">
            <Bar className="h-40 rounded-2xl border border-line bg-surface" />
            <Bar className="h-24 rounded-2xl border border-line bg-surface" />
            <Bar className="h-24 rounded-2xl border border-line bg-surface" />
          </div>
        </>
      )}
    </main>
  );
}
