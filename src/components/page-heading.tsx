export function PageHeading({eyebrow,title,subtitle}: {eyebrow?: string; title: string; subtitle: string}) {
  return <div className="mb-8"><div className="mb-3 text-[10px] font-semibold tracking-[.2em] text-accent">{eyebrow ?? "ORDERFLOW WORKSPACE"}</div><h1 className="text-3xl font-semibold tracking-[-.04em] text-white md:text-[34px]">{title}</h1><p className="mt-2 text-sm text-zinc-500">{subtitle}</p></div>;
}
