/** A contact's card, 40 by 28, drawn around its centre. */
export const ContactCard = ({ transform }: { transform: string }) => (
  <g transform={transform}>
    <rect x="-20" y="-14" width="40" height="28" rx="7" fill="#ff6b4a" />
    <circle cy="-5" r="5" fill="#f4fbf8" />
    <path d="M-9.500 9a9.500 8 0 0 1 19 0z" fill="#f4fbf8" />
  </g>
);

/** The shapes of assets/logo.svg. A book shaped like a C, whose colour follows the theme, and a contact's card leaving it. */
export const Logo = () => (
  <svg viewBox="0 0 64 64" className="logo size-8 shrink-0" aria-hidden="true">
    <path d="M48 9H17a9 9 0 0 0-9 9v28a9 9 0 0 0 9 9h31" fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" />
    <ContactCard transform="translate(42 32)" />
  </svg>
);
