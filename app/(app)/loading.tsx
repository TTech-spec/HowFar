/** Shown the instant a tab is tapped, while the next screen gets ready, so the app never feels stuck. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-4 pt-2">
      <div className="h-8 w-40 rounded-full bg-black/[0.06]" />
      <div className="h-28 rounded-3xl bg-black/[0.05]" />
      <div className="h-16 rounded-3xl bg-black/[0.04]" />
      <div className="h-16 rounded-3xl bg-black/[0.04]" />
      <div className="h-16 rounded-3xl bg-black/[0.03]" />
    </div>
  );
}
