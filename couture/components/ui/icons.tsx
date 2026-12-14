const P = ({ d, className = "size-[22px]" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
type I = { className?: string };
export const SearchIcon = (p: I) => <P {...p} d="M10.8 17.1a6.3 6.3 0 1 0 0-12.6 6.3 6.3 0 0 0 0 12.6Zm4.6-1.7 4.6 4.6" />;
export const UserIcon = (p: I) => <P {...p} d="M12 11.6a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4ZM4.7 20c.9-3.7 3.8-5.4 7.3-5.4s6.4 1.7 7.3 5.4" />;
export const HeartIcon = ({ on, className = "size-[22px]" }: I & { on?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" aria-hidden>
    <path d="M12 19.8s-7.6-4.5-8.7-9.2C2.5 7.3 4.6 4.7 7.5 4.7c1.9 0 3.5 1 4.5 2.7 1-1.7 2.6-2.7 4.5-2.7 2.9 0 5 2.6 4.2 5.9-1.1 4.7-8.7 9.2-8.7 9.2Z" />
  </svg>
);
export const BagIcon = (p: I) => <P {...p} d="M5.2 8.6h13.6l-1 11.4H6.2L5.2 8.6ZM9 8.6V7a3 3 0 0 1 6 0v1.6" />;
export const CloseIcon = (p: I) => <P {...p} d="m5.5 5.5 13 13m0-13-13 13" />;
export const MenuIcon = (p: I) => <P {...p} d="M3 8.5h18M3 15.5h18" />;
export const ArrowIcon = (p: I) => <P {...p} d="M3.5 12h17m-5.6-5.6 5.6 5.6-5.6 5.6" />;
export const CheckIcon = (p: I) => <P {...p} d="m5 12.6 4.6 4.6L19 7.6" />;
export const PlusIcon = (p: I) => <P {...p} d="M12 5v14M5 12h14" />;
export const MinusIcon = (p: I) => <P {...p} d="M5 12h14" />;
export const ExpandIcon = (p: I) => <P {...p} d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19 5l-5.6 5.6M5 19l5.6-5.6" />;
export const ResetIcon = (p: I) => <P {...p} d="M4.8 4.8v5h5M5.2 9.4a7.6 7.6 0 1 1-.7 4.4" />;
export const ChevronIcon = (p: I) => <P {...p} d="m6 9.5 6 5.5 6-5.5" />;
export const StarIcon = ({ on, className = "size-5" }: I & { on?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" aria-hidden>
    <path d="m12 3.6 2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.6l-5.2 2.9L8 13.7l-4.4-4 5.9-.7L12 3.6Z" />
  </svg>
);
