const PATHS = {
  refresh: 'M16.5 10a6.5 6.5 0 1 1-2-4.7M16.5 2.5v3.8h-3.8',
  more: 'M4.5 10h.01M10 10h.01M15.5 10h.01',
  qr: 'M3.5 3.5h5v5h-5ZM11.5 3.5h5v5h-5ZM3.5 11.5h5v5h-5ZM11.5 11.5h2v2M16.5 11.5v2M11.5 16.5h2M16.5 16.5h.01',
  chevron: 'm6 8 4 4 4-4',
  close: 'm5.5 5.5 9 9M14.5 5.5l-9 9',
  good: 'M10 2.8a7.2 7.2 0 1 1 0 14.4 7.2 7.2 0 0 1 0-14.4M6.9 10.2l2.2 2.2 4-4.5',
  warn: 'M10 3.2 2.6 16.4h14.8ZM10 8v4M10 14.2h.01',
  bad: 'M10 2.8a7.2 7.2 0 1 1 0 14.4 7.2 7.2 0 0 1 0-14.4M7.6 7.6l4.8 4.8M12.4 7.6l-4.8 4.8',
} as const;

const DOT_WIDTH = 2.4;
const LINE_WIDTH = 1.4;

export const Icon = ({ name, className = '' }: { name: keyof typeof PATHS; className?: string }) => (
  <svg viewBox="0 0 20 20" className={`size-5 ${className}`} fill="none" stroke="currentColor" strokeWidth={name === 'more' ? DOT_WIDTH : LINE_WIDTH} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
