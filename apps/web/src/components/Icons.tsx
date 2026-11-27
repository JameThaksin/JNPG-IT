// Inline line icons (no emoji, no icon-font dependency). Stroke follows currentColor.
type P = { size?: number; className?: string };
const base = (size: number, className?: string) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className, 'aria-hidden': true });

export const SearchIcon = ({ size = 22, className }: P) => <svg {...base(size, className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
export const ChevronDown = ({ size = 14, className }: P) => <svg {...base(size, className)}><path d="m6 9 6 6 6-6" /></svg>;
export const ArrowRight = ({ size = 18, className }: P) => <svg {...base(size, className)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const ChevronLeft = ({ size = 26, className }: P) => <svg {...base(size, className)}><path d="m15 6-6 6 6 6" /></svg>;
export const ChevronRight = ({ size = 26, className }: P) => <svg {...base(size, className)}><path d="m9 6 6 6-6 6" /></svg>;

const CAT: Record<string, JSX.Element> = {
  monitors: <><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M9 20h6M12 16v4" /></>,
  mice: <><rect x="6" y="3" width="12" height="18" rx="6" /><path d="M12 7v3" /></>,
  keyboards: <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>,
  headsets: <><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></>,
  microphones: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
};
export const CategoryIcon = ({ slug, size = 36, className }: P & { slug?: string }) => (
  <svg {...base(size, className)}>{(slug && CAT[slug]) || <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 12h6" /></>}</svg>
);
export const CartIcon = ({ size = 24, className }: P) => <svg {...base(size, className)}><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2.5 3.5h2.6l2.4 11.2h11.2l2.1-7.7H6.2" /></svg>;
export const UserIcon = ({ size = 22, className }: P) => <svg {...base(size, className)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;
export const LockIcon = ({ size = 16, className }: P) => <svg {...base(size, className)}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
export const TrashIcon = ({ size = 18, className }: P) => <svg {...base(size, className)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
