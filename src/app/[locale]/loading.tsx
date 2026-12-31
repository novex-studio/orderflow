export default function Loading() {
  return (
    <main className="space-y-5 animate-pulse" aria-label="Loading">
      <div className="h-7 w-48 rounded-lg bg-white/[.07]" />
      <div className="h-4 w-72 max-w-full rounded bg-white/[.05]" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({length: 4}, (_, index) => <div key={index} className="surface h-28 rounded-2xl" />)}
      </div>
      <div className="surface h-72 rounded-2xl" />
    </main>
  );
}
