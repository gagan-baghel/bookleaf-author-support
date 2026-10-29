/** The BookLeaf mark: a leaf whose vein doubles as a book's spine, on a sunflower tile. */
export function LeafMark({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M3.5 20.5C3.5 10.5 9.5 3.5 20.5 3.5c0 11-7 17-17 17Z" fill="currentColor" />
      <path d="M4.5 19.5 15 9" stroke="var(--color-sun)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function LogoTile({ className = 'size-10' }: { className?: string }) {
  return (
    <span className={`inline-flex flex-none items-center justify-center rounded-[10px] bg-sun ${className}`} aria-hidden="true">
      <LeafMark className="size-[55%] text-ink" />
    </span>
  );
}

export function Wordmark({ scope }: { scope?: string }) {
  return (
    <span className="flex items-center gap-3">
      <LogoTile />
      <span className="leading-tight">
        <span className="block text-[17px] font-semibold tracking-[-0.01em] text-ink">BookLeaf</span>
        {scope && <span className="block text-[12px] text-muted">{scope}</span>}
      </span>
    </span>
  );
}
