// Professional line icons for the admin panel (stroke = currentColor).
type P = { size?: number };
const b = (s: number) => ({ width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true });
export const IDashboard = ({ size = 20 }: P) => <svg {...b(size)}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>;
export const IBox = ({ size = 20 }: P) => <svg {...b(size)}><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></svg>;
export const ITag = ({ size = 20 }: P) => <svg {...b(size)}><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>;
export const IMegaphone = ({ size = 20 }: P) => <svg {...b(size)}><path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z" /><path d="M17 8a5 5 0 0 1 0 8" /></svg>;
export const IReceipt = ({ size = 20 }: P) => <svg {...b(size)}><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>;
export const ILogout = ({ size = 20 }: P) => <svg {...b(size)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>;
export const IMenu = ({ size = 22 }: P) => <svg {...b(size)}><path d="M3 6h18M3 12h18M3 18h18" /></svg>;
export const IClose = ({ size = 22 }: P) => <svg {...b(size)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const ICollapse = ({ size = 20 }: P) => <svg {...b(size)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M15 10l-2 2 2 2" /></svg>;
export const IStore = ({ size = 18 }: P) => <svg {...b(size)}><path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M3 9h18M9 20v-6h6v6" /></svg>;
export const IAlert = ({ size = 18 }: P) => <svg {...b(size)}><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>;
export const IBag = ({ size = 18 }: P) => <svg {...b(size)}><path d="M6 8h12l-1 12H7z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
export const ICoins = ({ size = 18 }: P) => <svg {...b(size)}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></svg>;
