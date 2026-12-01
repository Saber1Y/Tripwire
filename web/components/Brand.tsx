import Link from "next/link";

/** The mark is the product: a wire with a trigger ring on it. Same geometry as app/icon.svg and public/brand. */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round((size * 30) / 64)} viewBox="0 0 64 30" aria-hidden>
      <line x1="4" y1="15" x2="60" y2="15" stroke="var(--color-wire)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="32" cy="15" r="11" fill="var(--color-bg)" stroke="var(--color-wire)" strokeWidth="7" />
    </svg>
  );
}

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Tripwire home">
      <BrandMark />
      <span className="font-mono text-[13px] tracking-[0.22em] text-ink">TRIPWIRE</span>
    </Link>
  );
}
