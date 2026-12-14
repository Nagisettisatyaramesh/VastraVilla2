/** A narrow woven band in the vocabulary of each tradition, so every collection carries its own signature line. */
const BANDS: [test: RegExp, w: number, art: React.ReactNode][] = [
  // gopuram: stepped temple points
  [/kanchi|kanji/, 20, <path key="a" d="M0 16V14H1.5V11H3.5V8H5.5V5H7.5V2H12.5V5H14.5V8H16.5V11H18.5V14H20V16Z" fill="currentColor" />],
  // a jaal of buttas
  [/banaras/, 28, <g key="b" fill="currentColor"><ellipse cx="14" cy="4.4" rx="1.8" ry="3.4" /><ellipse cx="14" cy="11.6" rx="1.8" ry="3.4" /><ellipse cx="10.4" cy="8" rx="3.4" ry="1.8" /><ellipse cx="17.6" cy="8" rx="3.4" ry="1.8" /><circle cx="0" cy="8" r="1.4" /><circle cx="28" cy="8" r="1.4" /></g>],
  // sheer cloth: evenly spaced fine threads
  [/organza/, 6, <path key="c" d="M1 0V16M4 3V13" stroke="currentColor" strokeWidth="0.7" />],
  // lotus between bangle rings
  [/paithani/, 36, <g key="d" fill="none" stroke="currentColor" strokeWidth="1.1"><path d="M10 13C4 11 3 7 3 4c4 1 6 3 7 9Zm0 0c6-2 7-6 7-9-4 1-6 3-7 9Zm0 0C7 9 7 5 10 1c3 4 3 8 0 12Z" /><circle cx="27" cy="8" r="4.6" /><circle cx="27" cy="8" r="1.4" /></g>],
  // ikat: feathered, stepped diamonds
  [/ikat|pochampally/, 24, <path key="e" d="M12 0v3h3v2h3v2h3v2h-3v2h-3v2h-3v3M12 0v3H9v2H6v2H3v2h3v2h3v2h3v3M0 8h1.500M22.500 8H24" fill="none" stroke="currentColor" strokeWidth="1.3" />],
  // contemporary: one unequal stripe
  [/contemporary|designer/, 44, <path key="f" d="M0 4H44M0 9H26M0 14H12" stroke="currentColor" strokeWidth="1.2" />]
];
export function WeaveBand({ slug, className }: { slug: string; className?: string }) {
  const b = BANDS.find(([t]) => t.test(slug));
  if (!b) return null;
  const id = `band-${slug}`;
  return <svg className={className} width="100%" height="16" aria-hidden><defs><pattern id={id} width={b[1]} height="16" patternUnits="userSpaceOnUse">{b[2]}</pattern></defs><rect width="100%" height="16" fill={`url(#${id})`} /></svg>;
}
