export function ShortLinkDestination({ address, target }: { address: string; target: string }) {
  return (
    <div className="grid gap-1 rounded-xl border border-line bg-canvas p-3 sm:p-4">
      <span className="break-all font-medium text-accent">{address}</span>
      <span className="break-all text-xs text-muted-foreground">
        {target ? `Redirects to ${target}` : "Enter a destination to preview the redirect"}
      </span>
    </div>
  );
}
