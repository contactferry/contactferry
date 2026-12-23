import BD from 'country-flag-icons/react/3x2/BD';
import BR from 'country-flag-icons/react/3x2/BR';
import CN from 'country-flag-icons/react/3x2/CN';
import DE from 'country-flag-icons/react/3x2/DE';
import FR from 'country-flag-icons/react/3x2/FR';
import ID from 'country-flag-icons/react/3x2/ID';
import IN from 'country-flag-icons/react/3x2/IN';
import IR from 'country-flag-icons/react/3x2/IR';
import IT from 'country-flag-icons/react/3x2/IT';
import KW from 'country-flag-icons/react/3x2/KW';
import MX from 'country-flag-icons/react/3x2/MX';
import MY from 'country-flag-icons/react/3x2/MY';
import NL from 'country-flag-icons/react/3x2/NL';
import PH from 'country-flag-icons/react/3x2/PH';
import PK from 'country-flag-icons/react/3x2/PK';
import RU from 'country-flag-icons/react/3x2/RU';
import TR from 'country-flag-icons/react/3x2/TR';
import TZ from 'country-flag-icons/react/3x2/TZ';
import US from 'country-flag-icons/react/3x2/US';
import type { Locale } from '../../i18n';

/** Drawn from files in the extension: Windows shows flag emoji as two letters. */
const FLAGS: Record<Locale, typeof US> = {
  ar: KW,
  bn: BD,
  de: DE,
  en: US,
  es: MX,
  fa: IR,
  fil: PH,
  fr: FR,
  hi: IN,
  id: ID,
  it: IT,
  ml: IN,
  mr: IN,
  ms: MY,
  nl: NL,
  pt: BR,
  ru: RU,
  sw: TZ,
  ta: IN,
  te: IN,
  tr: TR,
  ur: PK,
  zh: CN,
};

/** Only a picture: many countries share a language, so its name must always be beside it. */
export function Flag({ locale }: { locale: Locale }) {
  const Picture = FLAGS[locale];
  return <Picture aria-hidden="true" className="flag" />;
}
