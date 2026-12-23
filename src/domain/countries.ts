import type { Contact, Phone } from './types';

export interface Country {
  callingCode: string;
  /** ISO 3166-1 alpha-2, or null for numbers that belong to no country. */
  region: string | null;
}

export interface CountryCount {
  region: string | null;
  callingCode: string | null;
  count: number;
}

// Shared codes list their principal region. +1 and +7 are refined below.
const REGIONS = `
1:US 7:RU
20:EG 211:SS 212:MA 213:DZ 216:TN 218:LY
220:GM 221:SN 222:MR 223:ML 224:GN 225:CI 226:BF 227:NE 228:TG 229:BJ
230:MU 231:LR 232:SL 233:GH 234:NG 235:TD 236:CF 237:CM 238:CV 239:ST
240:GQ 241:GA 242:CG 243:CD 244:AO 245:GW 246:IO 247:AC 248:SC 249:SD
250:RW 251:ET 252:SO 253:DJ 254:KE 255:TZ 256:UG 257:BI 258:MZ
260:ZM 261:MG 262:RE 263:ZW 264:NA 265:MW 266:LS 267:BW 268:SZ 269:KM
27:ZA 290:SH 291:ER 297:AW 298:FO 299:GL
30:GR 31:NL 32:BE 33:FR 34:ES
350:GI 351:PT 352:LU 353:IE 354:IS 355:AL 356:MT 357:CY 358:FI 359:BG
36:HU 370:LT 371:LV 372:EE 373:MD 374:AM 375:BY 376:AD 377:MC 378:SM 379:VA
380:UA 381:RS 382:ME 383:XK 385:HR 386:SI 387:BA 389:MK
39:IT 40:RO 41:CH 420:CZ 421:SK 423:LI 43:AT 44:GB 45:DK 46:SE 47:NO 48:PL 49:DE
500:FK 501:BZ 502:GT 503:SV 504:HN 505:NI 506:CR 507:PA 508:PM 509:HT
51:PE 52:MX 53:CU 54:AR 55:BR 56:CL 57:CO 58:VE
590:GP 591:BO 592:GY 593:EC 594:GF 595:PY 596:MQ 597:SR 598:UY 599:CW
60:MY 61:AU 62:ID 63:PH 64:NZ 65:SG 66:TH
670:TL 672:NF 673:BN 674:NR 675:PG 676:TO 677:SB 678:VU 679:FJ
680:PW 681:WF 682:CK 683:NU 685:WS 686:KI 687:NC 688:TV 689:PF
690:TK 691:FM 692:MH
81:JP 82:KR 84:VN 850:KP 852:HK 853:MO 855:KH 856:LA 86:CN 880:BD 886:TW
90:TR 91:IN 92:PK 93:AF 94:LK 95:MM 98:IR
960:MV 961:LB 962:JO 963:SY 964:IQ 965:KW 966:SA 967:YE 968:OM
970:PS 971:AE 972:IL 973:BH 974:QA 975:BT 976:MN 977:NP
992:TJ 993:TM 994:AZ 995:GE 996:KG 998:UZ
`;

const NON_GEOGRAPHIC = ['800', '808', '870', '878', '881', '882', '883', '888', '979', '991'];

const BY_CODE: ReadonlyMap<string, string | null> = new Map<string, string | null>([
  ...REGIONS.trim()
    .split(/\s+/)
    .map((entry) => entry.split(':') as [string, string]),
  ...NON_GEOGRAPHIC.map((code): [string, null] => [code, null]),
]);

/** North American area codes outside the United States, plus its territories. */
const NANP_AREAS: Readonly<Record<string, string>> = {
  CA: `204 226 236 249 250 257 263 289 306 343 354 365 367 368 382 403 416 418 428 431 437 438
       450 460 468 474 506 514 519 548 579 581 584 587 604 613 639 647 672 683 705 709 742 753
       778 780 782 807 819 825 867 873 879 902 905 942`,
  AG: '268',
  AI: '264',
  AS: '684',
  BB: '246',
  BM: '441',
  BS: '242',
  DM: '767',
  DO: '809 829 849',
  GD: '473',
  GU: '671',
  JM: '658 876',
  KN: '869',
  KY: '345',
  LC: '758',
  MP: '670',
  MS: '664',
  PR: '787 939',
  SX: '721',
  TC: '649',
  TT: '868',
  VC: '784',
  VG: '284',
  VI: '340',
};

const BY_AREA: ReadonlyMap<string, string> = new Map(
  Object.entries(NANP_AREAS).flatMap(([region, areas]) =>
    areas.split(/\s+/).map((area): [string, string] => [area, region]),
  ),
);

function refine(callingCode: string, national: string, region: string | null): string | null {
  if (callingCode === '1') return BY_AREA.get(national.slice(0, 3)) ?? region;
  if (callingCode === '7' && /^[67]/.test(national)) return 'KZ';
  return region;
}

/** Finds the country by the longest calling code that starts the number. */
export function detectCountry(phone: Phone): Country | null {
  const digits = phone.slice(1);
  for (let length = 3; length > 0; length--) {
    const callingCode = digits.slice(0, length);
    const region = BY_CODE.get(callingCode);
    if (region !== undefined) {
      return { callingCode, region: refine(callingCode, digits.slice(length), region) };
    }
  }
  return null;
}

const regionOf = (contact: Contact): string | null => detectCountry(contact.phone)?.region ?? null;

/** Largest first. Every number without a country shares a single entry. */
export function countByCountry(contacts: readonly Contact[]): CountryCount[] {
  const byRegion = new Map<string | null, CountryCount>();

  for (const contact of contacts) {
    const country = detectCountry(contact.phone);
    const region = country?.region ?? null;
    const known = byRegion.get(region);
    if (known) known.count++;
    else {
      const callingCode = region === null ? null : (country?.callingCode ?? null);
      byRegion.set(region, { region, callingCode, count: 1 });
    }
  }

  // Ties are ordered by region code, unknown last, so the result is stable.
  return [...byRegion.values()].sort(
    (a, b) =>
      b.count - a.count ||
      Number(a.region === null) - Number(b.region === null) ||
      (a.region ?? '').localeCompare(b.region ?? ''),
  );
}

export function filterByRegion(contacts: readonly Contact[], region: string | null): Contact[] {
  return contacts.filter((contact) => regionOf(contact) === region);
}
