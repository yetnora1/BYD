import { createContext, useContext } from 'react';
import AM from './am.json';

// Interface text. BYD's own content (taglines, specs, paints, features) is translated in am.json.
export const UI = {
  en: {
    locale: 'en-GB',
    showroom: 'Showroom UK',
    home: 'BYD Showroom, back to the car',
    language: 'Language',
    filterModels: 'Filter models',
    filters: { all: 'All models', electric: 'Electric', hybrid: 'Plug-in hybrid' },
    chooseModel: 'Choose a model',
    from: (p) => `from ${p}`,
    photos: (m) => `${m} photos`,
    dragToTurn: 'Drag to turn',
    cabinHint: 'Scroll to move through the cabin, front to back. Point to look around',
    stageOutside: (m, c, v) => `${m} in ${c}, ${v} view. Drag or use arrow keys to turn the car.`,
    stageInside: (m, i, n, cap) => `3D cabin of the ${m}, stop ${i} of ${n}: ${cap}. Scroll, drag or use arrow keys to move through the cabin, front to back.`,
    photoAlt: (m, c, v) => `BYD ${m} in ${c}, ${v} view`,
    previousView: 'Previous view',
    nextView: 'Next view',
    view: 'View',
    views: { Front: 'Front', 'Front ¾': 'Front ¾', Side: 'Side', Rear: 'Rear' },
    inside: 'Inside',
    cabinStops: 'Cabin stops',
    stop: (i, cap) => `Stop ${i}: ${cap}`,
    zones: ['', 'Cockpit', "Driver's seat", 'Centre console', 'Front seats', 'Rear seats', 'Roof', 'Boot'],
    zoneCaption: (zone, interior) => `${zone}, ${interior.toLowerCase()} interior`,
    configure: 'Configure',
    powertrain: { electric: 'Electric', hybrid: 'Plug-in hybrid' },
    version: 'Version',
    paint: 'Paint',
    interior: 'Interior',
    included: 'included',
    yours: (m) => `Your ${m}`,
    converted: (gbp, rate, date) => `BYD UK on-the-road price ${gbp}, converted at £1 = $${rate} (${date})`,
    priceAndSpec: (m) => `${m} price and specification`,
    plateFrom: 'From',
    plateUk: (p) => `${p} on the road in the UK`,
    inTrim: (t) => `In the ${t}`,
    insideTitle: (m) => `Inside the ${m}`,
    priceOnRequest: 'Price on request',
    onFilm: (m) => `${m} on film`,
    filmedByByd: 'Filmed by BYD',
    films: 'Films',
    playFilm: 'Play film',
    pauseFilm: 'Pause film',
    soundOn: 'Turn sound on',
    soundOff: 'Turn sound off',
    chapters: { Overview: 'Overview', Exterior: 'Exterior', Interior: 'Interior', Performance: 'Performance', Technology: 'Technology', Charging: 'Charging', Film: 'Film' },
    filmNote: 'Films by BYD, shown as published. BYD filmed each model in the paint it chose; the photos above show every paint.',
    title: (m) => `BYD ${m} · Showroom`,
  },
  am: {
    locale: 'am-ET',
    showroom: 'የመኪና ማሳያ',
    home: 'BYD የመኪና ማሳያ፣ ወደ መኪናው ይመለሱ',
    language: 'ቋንቋ',
    filterModels: 'ሞዴሎችን ይለዩ',
    filters: { all: 'ሁሉም ሞዴሎች', electric: 'ኤሌክትሪክ', hybrid: 'ተሰኪ ሃይብሪድ' },
    chooseModel: 'ሞዴል ይምረጡ',
    from: (p) => `ከ${p} ጀምሮ`,
    photos: (m) => `የ${m} ፎቶዎች`,
    dragToTurn: 'ለማዞር ይጎትቱ',
    cabinHint: 'ከፊት ወደ ኋላ በመኪናው ውስጥ ለመጓዝ ያሸብልሉ። ዙሪያውን ለማየት ጠቋሚውን ያንቀሳቅሱ',
    stageOutside: (m, c, v) => `${m} በ${c} ቀለም፣ የ${v} እይታ። መኪናውን ለማዞር ይጎትቱ ወይም የቀስት ቁልፎችን ይጠቀሙ።`,
    stageInside: (m, i, n, cap) => `የ${m} ባለ 3D ውስጣዊ ክፍል፣ ከ${n} ማቆሚያዎች ${i}ኛው፦ ${cap}። ከፊት ወደ ኋላ ለመጓዝ ያሸብልሉ፣ ይጎትቱ ወይም የቀስት ቁልፎችን ይጠቀሙ።`,
    photoAlt: (m, c, v) => `BYD ${m} በ${c} ቀለም፣ የ${v} እይታ`,
    previousView: 'ቀዳሚ እይታ',
    nextView: 'ቀጣይ እይታ',
    view: 'እይታ',
    views: { Front: 'ፊት', 'Front ¾': 'ፊት ¾', Side: 'ጎን', Rear: 'ኋላ' },
    inside: 'ውስጥ',
    cabinStops: 'የውስጥ ማቆሚያዎች',
    stop: (i, cap) => `ማቆሚያ ${i}፦ ${cap}`,
    zones: ['', 'የፊት ዳሽቦርድ', 'የአሽከርካሪ መቀመጫ', 'መሃል ኮንሶል', 'የፊት መቀመጫዎች', 'የኋላ መቀመጫዎች', 'ጣሪያ', 'የዕቃ ማስቀመጫ'],
    zoneCaption: (zone, interior) => `${zone}፣ ${interior} ውስጣዊ ክፍል`,
    configure: 'ያዋቅሩ',
    powertrain: { electric: 'ኤሌክትሪክ', hybrid: 'ተሰኪ ሃይብሪድ' },
    version: 'ስሪት',
    paint: 'ቀለም',
    interior: 'ውስጣዊ ክፍል',
    included: 'ተካትቷል',
    yours: (m) => `የእርስዎ ${m}`,
    converted: (gbp, rate, date) => `የBYD UK የመንገድ ላይ ዋጋ ${gbp}፣ በ£1 = $${rate} ተመን የተቀየረ (${date})`,
    priceAndSpec: (m) => `የ${m} ዋጋና ዝርዝር መግለጫ`,
    plateFrom: 'መነሻ ዋጋ',
    plateUk: (p) => `በዩናይትድ ኪንግደም ${p}`,
    inTrim: (t) => `${t} የሚያካትተው`,
    insideTitle: (m) => `የ${m} ውስጣዊ ክፍል`,
    priceOnRequest: 'ዋጋውን ይጠይቁ',
    onFilm: (m) => `${m} በቪዲዮ`,
    filmedByByd: 'በBYD የተቀረጸ',
    films: 'ቪዲዮዎች',
    playFilm: 'ቪዲዮውን አጫውት',
    pauseFilm: 'ቪዲዮውን አቁም',
    soundOn: 'ድምፅ አብራ',
    soundOff: 'ድምፅ አጥፋ',
    chapters: { Overview: 'አጠቃላይ እይታ', Exterior: 'ውጫዊ ገጽታ', Interior: 'ውስጣዊ ክፍል', Performance: 'አፈጻጸም', Technology: 'ቴክኖሎጂ', Charging: 'ቻርጅ', Film: 'ቪዲዮ' },
    filmNote: 'ቪዲዮዎቹ በBYD የተቀረጹና እንደታተሙ የቀረቡ ናቸው። BYD እያንዳንዱን ሞዴል በመረጠው ቀለም ቀርጿል፤ ከላይ ያሉት ፎቶዎች ሁሉንም ቀለሞች ያሳያሉ።',
    title: (m) => `BYD ${m} · የመኪና ማሳያ`,
  },
};

// Repetitive spec lines follow a few patterns; translate those by rule instead of one by one.
const RULES = [
  [/^(\d+(?:\.\d+)?) seconds\s*[–-]\s*0-62 mph$/i, '0–62 ማይል/ሰዓት በ$1 ሰከንድ'],
  [/^(\d+) miles electric range \(WLTP Combined\)$/i, '$1 ማይል የኤሌክትሪክ ርቀት (WLTP ጥምር)'],
  [/^Up to (\d+) miles combined range \(fuel & battery\)$/i, 'እስከ $1 ማይል ጥምር ርቀት (ነዳጅ እና ባትሪ)'],
  [/^(\d+(?:\.\d+)?) ?kWh Battery$/i, '$1 kWh ባትሪ'],
  [/^(\d+) miles of combined range$/i, '$1 ማይል ጥምር ርቀት'],
  [/^Up to (\d+) miles range \(WLTP\)$/i, 'እስከ $1 ማይል ርቀት (WLTP)'],
  [/^(\d+(?:\.\d+)?)["”] infotainment touchscreen$/i, '$1 ኢንች የመረጃና መዝናኛ ንክኪ ስክሪን'],
  [/^(\d+(?:\.\d+)?)["”] touchscreen$/i, '$1 ኢንች ንክኪ ስክሪን'],
  [/^(\d+)(?:"|’’) Alloy Wheels$/i, '$1 ኢንች አሎይ ጎማዎች'],
];

// BYD's page text was cut at a length limit; end English copy on its last whole sentence.
export const tidy = (s) => {
  if (!s || s.length < 250 || /[.!?)"”*]$/.test(s.trim())) return s; // only long copy was cut
  const end = Math.max(s.lastIndexOf('. '), s.lastIndexOf('! '), s.lastIndexOf('? '));
  return end > 40 ? s.slice(0, end + 1) : `${s.trim()}…`;
};

export function translator(lang) {
  if (lang !== 'am') return (s) => tidy(s);
  return (s) => {
    if (!s) return s;
    const key = s.replace(/​/g, '').trim();
    if (AM[key]) return AM[key];
    for (const [re, out] of RULES) if (re.test(key)) return key.replace(re, out);
    return s; // model names, units and figures stay as BYD writes them
  };
}

export const LangContext = createContext({ lang: 'en', t: UI.en, tx: translator('en') });
export const useLang = () => useContext(LangContext);
