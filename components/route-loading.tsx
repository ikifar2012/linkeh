type LoadingKind =
  | "article"
  | "authSplit"
  | "authCard"
  | "accountSetup"
  | "recoverySetup"
  | "consent"
  | "overview"
  | "analytics"
  | "profileEditor"
  | "settings"
  | "billing"
  | "domains"
  | "connectDomain"
  | "shortlinks"
  | "agents"
  | "admin"
  | "adminUser"
  | "newPage";

function Bar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`max-w-full rounded-full bg-ink/10 motion-safe:animate-pulse ${className}`}
    />
  );
}

function Field({ area = false }: { area?: boolean }) {
  return (
    <div className="grid gap-2">
      <Bar className="h-3 w-24" />
      <Bar className={`w-full rounded-lg ${area ? "h-28" : "h-11"}`} />
    </div>
  );
}

function Panel({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border border-line bg-surface p-5 sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

function PageHeading({ short = false }: { short?: boolean }) {
  return (
    <header className="border-b border-line pb-6">
      <Bar className="h-3 w-28" />
      <Bar className={`mt-3 h-9 max-w-full rounded-md ${short ? "w-48" : "w-64"}`} />
      <Bar className="mt-3 h-4 w-full max-w-xl" />
    </header>
  );
}

function ArticleLoading() {
  return (
    <main
      aria-label="Loading page"
      aria-busy="true"
      className="mx-auto max-w-3xl px-5 pt-5 pb-12 sm:px-8 sm:py-12"
    >
      <Bar className="h-4 w-24" />
      <Bar className="mt-8 h-10 w-72 max-w-full rounded-md" />
      <div className="mt-8 space-y-5">
        <Bar className="h-4 w-full" />
        <Bar className="h-4 w-[94%]" />
        <Bar className="h-4 w-[82%]" />
        <Bar className="h-4 w-full" />
        <Bar className="h-4 w-[91%]" />
        <Bar className="h-4 w-[74%]" />
      </div>
      <div className="mt-10 space-y-8">
        {[0, 1, 2].map((section) => (
          <section key={section} className="space-y-3">
            <Bar className="h-5 w-44" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-[88%]" />
            <Bar className="h-4 w-[70%]" />
          </section>
        ))}
      </div>
    </main>
  );
}

function AuthSplitLoading() {
  return (
    <main
      aria-label="Loading sign-in page"
      aria-busy="true"
      className="min-h-[100svh] bg-canvas px-4 py-4 text-ink sm:px-8 sm:py-8"
    >
      <header className="mx-auto flex max-w-6xl items-center justify-between border-b border-line pb-4">
        <Bar className="h-7 w-28" />
        <Bar className="h-3 w-36" />
      </header>
      <section className="mx-auto grid max-w-md items-center gap-7 py-8 sm:gap-10 sm:py-12 lg:min-h-[calc(100svh-9rem)] lg:max-w-6xl lg:grid-cols-[1fr_0.8fr] lg:gap-16">
        <div className="max-w-xl">
          <Bar className="h-3 w-40" />
          <Bar className="mt-4 h-16 w-full max-w-lg rounded-xl sm:h-28" />
          <Bar className="mt-5 h-4 w-full max-w-md" />
          <Bar className="mt-3 h-4 w-4/5 max-w-sm" />
          <Bar className="mt-8 h-4 w-48" />
        </div>
        <Panel className="w-full max-w-md lg:justify-self-end">
          <div className="flex items-center gap-3 border-b border-line pb-5">
            <Bar className="size-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Bar className="h-4 w-40" />
              <Bar className="h-3 w-52 max-w-full" />
            </div>
          </div>
          <div className="mt-6 grid gap-3">
            <Bar className="h-12 w-full rounded-lg" />
            <Bar className="h-12 w-full rounded-lg" />
          </div>
          <Bar className="mt-5 h-4 w-3/4" />
          <Bar className="mt-7 h-4 w-full" />
        </Panel>
      </section>
    </main>
  );
}

function CardFormLoading({ consent = false }: { consent?: boolean }) {
  return (
    <main
      aria-label={consent ? "Loading consent page" : "Loading recovery page"}
      aria-busy="true"
      className="grid min-h-[100svh] place-items-center bg-canvas px-5 py-10 text-ink"
    >
      <Panel className="w-full max-w-md">
        {consent ? (
          <>
            <Bar className="h-9 w-60 max-w-full rounded-md" />
            <Bar className="mt-3 h-4 w-full" />
            <Bar className="mt-2 h-4 w-4/5" />
            <div className="mt-6 space-y-3 border-t border-line pt-5">
              <Bar className="h-4 w-full" />
              <Bar className="h-4 w-[85%]" />
              <Bar className="h-4 w-[72%]" />
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Bar className="h-11 rounded-lg" />
              <Bar className="h-11 rounded-lg" />
            </div>
          </>
        ) : (
          <>
            <Bar className="h-3 w-24" />
            <Bar className="mt-6 h-8 w-64 max-w-full rounded-md" />
            <Bar className="mt-3 h-4 w-full" />
            <Bar className="mt-2 h-4 w-[82%]" />
            <div className="mt-7 space-y-4">
              <Field />
              <Field />
              <Bar className="h-11 w-full rounded-lg" />
            </div>
            <Bar className="mt-6 h-3 w-[88%]" />
          </>
        )}
      </Panel>
    </main>
  );
}

function AccountSetupLoading() {
  return (
    <main
      aria-label="Loading account setup"
      aria-busy="true"
      className="mx-auto flex min-h-[100svh] max-w-xl items-center px-5 py-12"
    >
      <div className="w-full">
        <Bar className="h-4 w-28" />
        <Bar className="mt-3 h-9 w-72 max-w-full rounded-md" />
        <Bar className="mt-3 h-4 w-full max-w-lg" />
        <Panel className="mt-6">
          <div className="space-y-4">
            <Field />
            <Field />
            <Bar className="h-11 w-36 rounded-lg" />
          </div>
        </Panel>
      </div>
    </main>
  );
}

function RecoverySetupLoading() {
  return (
    <main
      aria-label="Loading recovery setup"
      aria-busy="true"
      className="mx-auto flex min-h-[100svh] max-w-xl items-center px-5 py-12"
    >
      <div className="w-full">
        <Bar className="h-4 w-28" />
        <Bar className="mt-3 h-9 w-72 max-w-full rounded-md" />
        <Bar className="mt-3 h-4 w-full" />
        <Bar className="mt-2 h-4 w-[88%]" />
        <Panel className="mt-6">
          <div className="flex items-center gap-3">
            <Bar className="size-10 rounded-xl" />
            <Bar className="h-4 w-36" />
          </div>
          <Bar className="mt-3 h-4 w-full max-w-xl" />
          <Bar className="mt-1 h-4 w-[85%]" />
          <div className="mt-5 grid max-w-md gap-3">
            <Field />
            <Bar className="h-10 w-52 rounded-lg" />
          </div>
        </Panel>
        <Bar className="mt-5 h-4 w-72 max-w-full" />
      </div>
    </main>
  );
}

function DashboardShell({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <main
      aria-label={`Loading ${label}`}
      aria-busy="true"
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
    >
      {children}
    </main>
  );
}

function TrafficLoading() {
  return (
    <Panel>
      <Bar className="h-5 w-24" />
      <Bar className="mx-auto my-6 aspect-[2/1] max-w-64 rounded-t-full rounded-b-none" />
      <div className="grid gap-6 py-3">
        {[0, 1, 2].map((row) => (
          <Bar key={row} className="h-5 w-full" />
        ))}
      </div>
    </Panel>
  );
}

function OverviewLoading() {
  return (
    <DashboardShell label="creator studio">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-5">
        <div>
          <Bar className="h-4 w-28" />
          <Bar className="mt-3 h-9 w-40 max-w-full rounded-md" />
        </div>
        <Bar className="h-11 w-28 rounded-lg" />
      </header>
      <div className="grid gap-5 xl:grid-cols-[minmax(320px,1fr)_2fr]">
        <div className="grid content-start gap-3">
          <TrafficLoading />
          <Bar className="h-11 rounded-lg" />
        </div>
        <section className="grid min-w-0 overflow-hidden rounded-2xl bg-ink text-canvas lg:grid-cols-2">
          <div className="flex min-h-[240px] flex-col items-start justify-between gap-7 p-6 sm:p-9">
            <div>
              <Bar className="h-4 w-28 bg-canvas/20" />
              <Bar className="mt-7 h-10 w-full max-w-sm rounded-md bg-canvas/20" />
              <Bar className="mt-3 h-4 w-full max-w-md bg-canvas/20" />
            </div>
            <Bar className="h-10 w-36 rounded-lg bg-canvas/20" />
          </div>
          <div className="flex min-h-[220px] items-center justify-center bg-accent px-6 py-8 sm:px-9">
            <div className="w-full max-w-sm rounded-2xl border border-ink/10 bg-canvas p-5">
              <Bar className="h-3 w-24" />
              <Bar className="mt-4 h-6 w-40" />
              <Bar className="mt-4 h-12 w-full rounded-xl" />
              <Bar className="mt-3 h-12 w-full rounded-xl" />
            </div>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}

function AnalyticsLoading() {
  return (
    <DashboardShell label="analytics">
      <PageHeading />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Bar className="h-10 w-48 rounded-lg" />
        <Bar className="h-10 w-32 rounded-lg" />
        <Bar className="h-10 w-28 rounded-lg" />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(300px,1fr)_minmax(0,2fr)]">
        <TrafficLoading />
        <Panel>
          <Bar className="h-5 w-40" />
          <Bar className="mt-2 h-3 w-64 max-w-full" />
          <Bar className="mt-6 h-64 w-full rounded-xl" />
        </Panel>
        <Panel>
          <Bar className="h-64 w-full rounded-xl" />
        </Panel>
        <Panel>
          <Bar className="h-5 w-36" />
          <div className="mt-6 space-y-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i}>
                <Bar className="h-3 w-full" />
                <Bar className="mt-2 h-2 w-3/4 rounded-full" />
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </DashboardShell>
  );
}

function ProfileEditorLoading() {
  return (
    <main
      aria-label="Loading page editor"
      aria-busy="true"
      className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 lg:px-8"
    >
      <header className="sticky top-14 z-30 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-4 sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-3">
          <Bar className="size-11 shrink-0 rounded-xl" />
          <div>
            <Bar className="h-3 w-20" />
            <Bar className="mt-2 h-5 w-32" />
          </div>
        </div>
        <div className="flex gap-2">
          <Bar className="h-11 w-24 rounded-lg" />
          <Bar className="h-11 w-24 rounded-lg" />
        </div>
      </header>
      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-6">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1">
            {[0, 1, 2].map((i) => (
              <Bar key={i} className="h-10 rounded-lg" />
            ))}
          </div>
          <Panel>
            <Bar className="h-5 w-24" />
            <Bar className="mt-2 h-3 w-64 max-w-full" />
            <div className="mt-5 grid gap-4">
              <Field />
              <Field area />
              <Bar className="h-28 rounded-xl" />
              <Bar className="h-20 rounded-xl" />
            </div>
          </Panel>
        </div>
        <Panel className="hidden xl:block">
          <Bar className="mx-auto size-16 rounded-full" />
          <Bar className="mx-auto mt-4 h-5 w-32" />
          <Bar className="mx-auto mt-2 h-3 w-48" />
          <div className="mt-8 space-y-3">
            <Bar className="h-12 rounded-xl" />
            <Bar className="h-12 rounded-xl" />
            <Bar className="h-12 rounded-xl" />
          </div>
        </Panel>
      </div>
    </main>
  );
}

function SettingsLoading() {
  return (
    <main
      aria-label="Loading account settings"
      aria-busy="true"
      className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 sm:px-6 lg:px-8 lg:pt-8"
    >
      <header className="border-b border-line pb-8">
        <Bar className="h-9 w-64 max-w-full rounded-md" />
        <Bar className="mt-3 h-4 w-full max-w-xl" />
      </header>
      <Panel className="mt-8">
        <Bar className="h-5 w-36" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field />
          <Field />
        </div>
        <div className="mt-7 border-t border-line pt-6">
          <Bar className="h-5 w-32" />
          <Bar className="mt-3 h-4 w-full max-w-md" />
          <Bar className="mt-4 h-4 w-56" />
        </div>
      </Panel>
      <div className="mt-10">
        <Bar className="h-6 w-24" />
        <Bar className="mt-2 h-4 w-80 max-w-full" />
      </div>
      <div className="mt-4 space-y-4">
        {[0, 1, 2].map((i) => (
          <Panel key={i}>
            <Bar className="h-5 w-28" />
            <Bar className="mt-3 h-4 w-full max-w-lg" />
            <Bar className="mt-5 h-11 w-32 rounded-lg" />
          </Panel>
        ))}
      </div>
    </main>
  );
}

function BillingLoading() {
  return (
    <DashboardShell label="billing">
      <PageHeading />
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-14">
        <section>
          <Bar className="h-6 w-44" />
          <div className="mt-4 divide-y divide-line">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3 py-4">
                <Bar className="mt-1 size-5 shrink-0 rounded-md" />
                <div className="flex-1">
                  <Bar className="h-4 w-36" />
                  <Bar className="mt-2 h-3 w-full" />
                  <Bar className="mt-1 h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        </section>
        <Panel>
          <div className="flex gap-3">
            <Bar className="size-10 rounded-xl" />
            <div>
              <Bar className="h-3 w-24" />
              <Bar className="mt-2 h-5 w-40" />
            </div>
          </div>
          <Bar className="mt-5 h-4 w-full" />
          <Bar className="mt-2 h-4 w-4/5" />
          <Bar className="mt-6 h-11 w-40 rounded-lg" />
        </Panel>
      </div>
    </DashboardShell>
  );
}

function DomainsLoading({ connect = false }: { connect?: boolean }) {
  return (
    <DashboardShell label={connect ? "domain setup" : "domains"}>
      {connect ? (
        <Bar className="h-4 w-32" />
      ) : (
        <>
          <Bar className="h-4 w-28" />
          <Bar className="mt-3 h-9 w-56 rounded-md" />
          <Bar className="mt-3 h-4 w-full max-w-xl" />
        </>
      )}
      {connect ? (
        <Panel className="mt-6">
          <Bar className="h-6 w-64 max-w-full" />
          <Bar className="mt-3 h-4 w-full max-w-lg" />
          <div className="mt-8 space-y-4">
            <Field />
            <Field />
            <Bar className="h-11 w-40 rounded-lg" />
          </div>
        </Panel>
      ) : (
        <>
          <Panel className="mt-8">
            <Bar className="h-5 w-40" />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Bar className="h-11 w-full max-w-sm rounded-lg" />
              <Bar className="h-11 w-28 rounded-lg" />
            </div>
          </Panel>
          <div className="mt-6 flex items-end justify-between">
            <Bar className="h-6 w-44" />
            <Bar className="h-10 w-36 rounded-lg" />
          </div>
          <div className="mt-4 space-y-3">
            {[0, 1].map((i) => (
              <Panel key={i}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Bar className="h-5 w-52 max-w-full" />
                    <Bar className="mt-2 h-3 w-40" />
                  </div>
                  <Bar className="h-9 w-24 rounded-lg" />
                </div>
              </Panel>
            ))}
          </div>
        </>
      )}
    </DashboardShell>
  );
}

function ShortLinksLoading() {
  return (
    <DashboardShell label="short links">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <Bar className="h-3 w-28" />
          <Bar className="mt-2 h-9 w-56 rounded-md" />
          <Bar className="mt-3 h-4 w-full max-w-xl" />
        </div>
        <Panel className="flex items-center gap-3">
          <Bar className="size-5 rounded-full" />
          <div>
            <Bar className="h-5 w-24" />
            <Bar className="mt-2 h-3 w-36" />
          </div>
        </Panel>
      </header>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(290px,360px)]">
        <div className="min-w-0 space-y-4">
          <Panel>
            <Bar className="h-5 w-36" />
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="border-b border-line py-3">
                  <Bar className="h-4 w-48" />
                  <Bar className="mt-2 h-3 w-64 max-w-full" />
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <div className="min-w-0 order-first xl:order-2">
          <Panel>
            <div className="flex items-center gap-3">
              <Bar className="size-10 rounded-lg" />
              <div>
                <Bar className="h-4 w-36" />
                <Bar className="mt-2 h-3 w-48 max-w-full" />
              </div>
            </div>
            <div className="mt-5 grid gap-4">
              <Field />
              <Field />
              <Bar className="h-10 w-full rounded-lg" />
              <Bar className="h-11 w-40 rounded-lg" />
            </div>
          </Panel>
        </div>
      </div>
    </DashboardShell>
  );
}

function AgentsLoading() {
  return (
    <DashboardShell label="AI agents">
      <PageHeading />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
        <Panel>
          <Bar className="h-5 w-48" />
          <Bar className="mt-2 h-3 w-full max-w-md" />
          <div className="mt-5 flex gap-3">
            <Bar className="h-11 flex-1 rounded-lg" />
            <Bar className="h-11 w-32 rounded-lg" />
          </div>
          <Bar className="mt-6 h-4 w-40" />
          <Bar className="mt-3 h-28 w-full rounded-xl" />
        </Panel>
        <Panel>
          <Bar className="h-5 w-40" />
          <Bar className="mt-3 h-4 w-full" />
          <Bar className="mt-2 h-4 w-4/5" />
          <Bar className="mt-6 h-24 w-full rounded-xl" />
          <Bar className="mt-4 h-11 w-32 rounded-lg" />
        </Panel>
      </div>
      <Panel className="mt-6">
        <Bar className="h-5 w-44" />
        {[0, 1].map((i) => (
          <div
            key={i}
            className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4"
          >
            <div>
              <Bar className="h-4 w-40" />
              <Bar className="mt-2 h-3 w-52" />
            </div>
            <Bar className="h-9 w-24 rounded-lg" />
          </div>
        ))}
      </Panel>
    </DashboardShell>
  );
}

function AdminLoading({ detail = false }: { detail?: boolean }) {
  return (
    <main
      aria-label={detail ? "Loading account support" : "Loading administration"}
      aria-busy="true"
      className={`mx-auto w-full ${detail ? "max-w-5xl" : "max-w-7xl"} px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-10`}
    >
      {detail ? (
        <>
          <Bar className="h-4 w-28" />
          <header className="mt-6 border-b border-line pb-7">
            <Bar className="h-3 w-32" />
            <Bar className="mt-3 h-9 w-80 max-w-full" />
            <Bar className="mt-3 h-4 w-full max-w-lg" />
            <Bar className="mt-2 h-4 w-64" />
          </header>
          <Bar className="mt-8 h-6 w-52" />
          <div className="mt-4 space-y-4">
            {[0, 1].map((i) => (
              <Panel key={i}>
                <div className="flex justify-between gap-4">
                  <div>
                    <Bar className="h-5 w-48" />
                    <Bar className="mt-2 h-3 w-64" />
                  </div>
                  <Bar className="h-9 w-28 rounded-lg" />
                </div>
                <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                  {[0, 1].map((j) => (
                    <div key={j}>
                      <Bar className="h-3 w-28" />
                      <Bar className="mt-2 h-4 w-40" />
                    </div>
                  ))}
                </div>
              </Panel>
            ))}
          </div>
        </>
      ) : (
        <>
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-7">
            <div>
              <Bar className="h-3 w-32" />
              <Bar className="mt-3 h-9 w-64" />
              <Bar className="mt-3 h-4 w-full max-w-2xl" />
            </div>
            <Bar className="h-10 w-32 rounded-lg" />
          </header>
          <section className="mt-7 grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]">
            {[0, 1, 2].map((i) => (
              <Panel key={i} className="h-28">
                <Bar className="h-3 w-28" />
                <Bar className="mt-4 h-8 w-24" />
                <Bar className="mt-2 h-3 w-36" />
              </Panel>
            ))}
          </section>
          <section className="mt-9">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <Bar className="h-6 w-40" />
                <Bar className="mt-2 h-4 w-64" />
              </div>
              <Bar className="h-11 w-72 max-w-full rounded-lg" />
            </div>
            <div className="mt-5 flex gap-2 border-b border-line pb-4">
              {[0, 1, 2, 3].map((i) => (
                <Bar key={i} className="h-9 w-20 rounded-lg" />
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Panel key={i} className="flex items-center justify-between gap-4">
                  <div>
                    <Bar className="h-4 w-48" />
                    <Bar className="mt-2 h-3 w-64" />
                  </div>
                  <Bar className="h-9 w-24 rounded-lg" />
                </Panel>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function NewPageLoading() {
  return (
    <main
      aria-label="Loading new page form"
      aria-busy="true"
      className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <Bar className="h-4 w-32" />
      <Bar className="mt-6 h-9 w-72 max-w-full rounded-md" />
      <Bar className="mt-3 h-4 w-full max-w-lg" />
      <div className="mt-8 space-y-4">
        <Field />
        <Bar className="h-11 w-36 rounded-lg" />
      </div>
    </main>
  );
}

const loaders: Record<LoadingKind, () => React.ReactNode> = {
  article: ArticleLoading,
  authSplit: AuthSplitLoading,
  authCard: () => <CardFormLoading />,
  accountSetup: AccountSetupLoading,
  recoverySetup: RecoverySetupLoading,
  consent: () => <CardFormLoading consent />,
  overview: OverviewLoading,
  analytics: AnalyticsLoading,
  profileEditor: ProfileEditorLoading,
  settings: SettingsLoading,
  billing: BillingLoading,
  domains: () => <DomainsLoading />,
  connectDomain: () => <DomainsLoading connect />,
  shortlinks: ShortLinksLoading,
  agents: AgentsLoading,
  admin: () => <AdminLoading />,
  adminUser: () => <AdminLoading detail />,
  newPage: NewPageLoading,
};

export function RouteLoading({ kind }: { kind: LoadingKind }) {
  const Loading = loaders[kind];
  return <Loading />;
}
