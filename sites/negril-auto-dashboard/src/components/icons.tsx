import type { SVGProps } from 'react'

const S = (p: SVGProps<SVGSVGElement>) => ({ width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, ...p })

export const IToday = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M4 13a8 8 0 1 1 16 0" /><path d="M12 13l4-4" /><path d="M4 17h16" /></svg>
export const ISell = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M4 5h2l2.2 10.2a2 2 0 0 0 2 1.6h6.6a2 2 0 0 0 2-1.5L20 9H7" /><circle cx="10" cy="20" r="1.2" /><circle cx="17" cy="20" r="1.2" /></svg>
export const IQuotes = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="10" y="4" width="5" height="11" rx="1.5" /><rect x="17" y="4" width="4" height="7" rx="1.5" /></svg>
export const IInventory = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" /><path d="M4 7.5 12 12l8-4.5M12 12v9" /></svg>
export const ICustomers = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-2.5-5.1" /></svg>
export const IReports = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
export const ISettings = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
export const ISearch = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
export const IPlus = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M12 5v14M5 12h14" /></svg>
export const IMinus = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M5 12h14" /></svg>
export const IX = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>
export const IPhone = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z" /></svg>
export const IWhatsApp = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3Z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2Z" /></svg>
export const ICheck = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
export const ICamera = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M4 7h3l2-3h6l2 3h3v13H4Z" /><circle cx="12" cy="13" r="4" /></svg>
export const IDownload = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M12 4v11m0 0-4-4m4 4 4-4M4 20h16" /></svg>
export const IUpload = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M12 20V9m0 0-4 4m4-4 4 4M4 4h16" /></svg>
export const ILock = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
export const IChevron = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="m9 6 6 6-6 6" /></svg>
export const ICollapse = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M15 6 9 12l6 6M4 4v16" /></svg>
export const IWifiOff = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M2 8.5a15 15 0 0 1 5-2.9M22 8.5a15 15 0 0 0-11-3.4M5 12a10 10 0 0 1 3-1.9M19 12a10 10 0 0 0-5.5-2.6M8.5 15.5a5 5 0 0 1 7 0M3 3l18 18" /><circle cx="12" cy="19" r="1" /></svg>
export const IPrinter = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7Z" /></svg>
export const ISpark = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>
export const IUser = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
export const IBarcode = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12" /></svg>
export const IGlobe = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
export const IArrowUpRight = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M7 17 17 7M8 7h9v9" /></svg>
export const IPin = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
export const IBox = (p: SVGProps<SVGSVGElement>) => <svg {...S(p)}><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z" /><path d="m3 7.5 9 4.5 9-4.5M12 12v9" /></svg>
