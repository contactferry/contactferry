import { ContactCard } from './Logo';

const CENTRE = 210;

/** The cards on one side of the book, growing as they come closer. */
const CARDS = [
  { distance: 46, y: 81, scale: 0.5, turn: 10 },
  { distance: 92, y: 84, scale: 0.65, turn: -6 },
  { distance: 140, y: 82, scale: 0.8, turn: 6 },
  { distance: 190, y: 74, scale: 0.95, turn: -10 },
];

/**
 * The logo's idea as a wide picture: contacts leave the phone book. It stays
 * below the counts, and it is symmetrical, so it needs no mirroring for Arabic.
 */
export const CardsScene = () => (
  <svg viewBox="0 0 420 108" className="absolute inset-0 size-full" aria-hidden="true">
    <path d="M0 88Q105 100 210 92Q315 100 420 88V108H0Z" fill="#0b4f43" />
    {CARDS.flatMap(({ distance, y, scale, turn }) =>
      [-1, 1].map((side) => (
        <ContactCard key={side * distance} transform={`translate(${CENTRE + side * distance} ${y}) rotate(${side * turn}) scale(${scale})`} />
      )),
    )}
    <path d="M210 84C200 75 186 74 174 78V108H246V78C234 74 220 75 210 84Z" fill="#0f7a5c" />
    <path d="M210 84V108" stroke="#0b4f43" strokeWidth="2" />
  </svg>
);
