import type { Locale } from './types.js';

/** Identifier for neighborhood clean-air community pledges. */
export type CommunityPledgeId =
  | 'carpool'
  | 'no_waste_burning'
  | 'wet_sweeping'
  | 'check_vulnerable_neighbors'
  | 'no_firecrackers';

/** Localized neighborhood pledge item with estimated per-household daily pollutant impact. */
export interface CommunityPledgeItem {
  id: CommunityPledgeId;
  co2SavedGramsPerDay: number;
  pm25AvertedGramsPerDay: number;
  label: Record<Locale, string>;
  impactNote: Record<Locale, string>;
}

/** Predefined community pledges displayed in the Community Hub organizer. */
export const COMMUNITY_PLEDGES: readonly CommunityPledgeItem[] = [
  {
    id: 'carpool',
    co2SavedGramsPerDay: 1450,
    pm25AvertedGramsPerDay: 1.2,
    label: {
      en: 'Shared school/office carpool (2+ days/week)',
      hi: 'स्कूल/ऑफिस के लिए साझा कारपूल (सप्ताह में 2+ दिन)',
      es: 'Viaje compartido al trabajo o escuela (2+ días/sem)',
      ar: 'مشاركة السيارة للمدرسة أو العمل (يومان+ أسبوعياً)',
    },
    impactNote: {
      en: 'Estimate: ~1.45 kg CO₂e & ~1.2 g PM/day equivalent averaged per household',
      hi: 'अनुमान: प्रति परिवार औसतन ~1.45 kg CO₂e और ~1.2 g PM/दिन की बचत',
      es: 'Estimación: ~1.45 kg CO₂e y ~1.2 g PM/día por hogar',
      ar: 'تقدير: توفير ~1.45 كغ CO₂e و~1.2 غ PM يومياً لكل أسرة',
    },
  },
  {
    id: 'no_waste_burning',
    co2SavedGramsPerDay: 420,
    pm25AvertedGramsPerDay: 6.5,
    label: {
      en: 'Zero leaf, trash, or wood burning in the lane',
      hi: 'गली में सूखे पत्ते, कूड़ा या लकड़ी बिल्कुल न जलाना',
      es: 'Cero quema de hojas, basura o leña en la calle',
      ar: 'عدم حرق الأوراق أو النفايات أو الخشب إطلاقاً',
    },
    impactNote: {
      en: 'Estimate: prevents ~6.5 g/day localized toxic PM2.5 smoke',
      hi: 'अनुमान: ~6.5 g/दिन जहरीला स्थानीय PM2.5 धुआँ रोकता है',
      es: 'Estimación: evita ~6.5 g/día de humo tóxico PM2.5',
      ar: 'تقدير: يمنع ~6.5 غ/يوم من دخان PM2.5 السام المحلي',
    },
  },
  {
    id: 'wet_sweeping',
    co2SavedGramsPerDay: 60,
    pm25AvertedGramsPerDay: 2.8,
    label: {
      en: 'Damp-sweep driveway & lane instead of dry brooming',
      hi: 'सूखी झाड़ू के बजाय पानी छिड़काव कर सफाई',
      es: 'Barrido húmedo de aceras en lugar de barrido en seco',
      ar: 'كنس الممرات بالماء بدلاً من الكنس الجاف',
    },
    impactNote: {
      en: 'Estimate: cuts resuspended road dust & PM by ~2.8 g/day locally',
      hi: 'अनुमान: उड़ने वाली धूल और PM में ~2.8 g/दिन की कमी',
      es: 'Estimación: reduce ~2.8 g/día de polvo resuspendido',
      ar: 'تقدير: يقلل الغبار المتطاير بنحو ~2.8 غ/يوم',
    },
  },
  {
    id: 'check_vulnerable_neighbors',
    co2SavedGramsPerDay: 0,
    pm25AvertedGramsPerDay: 0.4,
    label: {
      en: 'Check on elderly & asthmatic neighbors on severe AQI days',
      hi: 'खराब AQI दिनों में बुजुर्ग व अस्थमा पड़ोसियों का हाल पूछना',
      es: 'Acompañar a vecinos mayores o con asma en días críticos',
      ar: 'الاطمئنان على الجيران المسنين ومرضى الربو في أيام التلوث الشديد',
    },
    impactNote: {
      en: 'Helps high-risk households avoid peak-hour errands & stock N95s',
      hi: 'संवेदनशील परिवारों को पीक स्मॉग में बाहर जाने से बचाता है',
      es: 'Ayuda a hogares vulnerables a evitar salidas en horas pico',
      ar: 'يساعد الأسر الأكثر عرضة للخطر على تجنب الخروج وقت الذروة',
    },
  },
  {
    id: 'no_firecrackers',
    co2SavedGramsPerDay: 300,
    pm25AvertedGramsPerDay: 8.0,
    label: {
      en: '100% cracker-free celebrations & events',
      hi: 'त्योहारों और आयोजनों में पटाखों का पूर्ण बहिष्कार',
      es: 'Celebraciones 100% libres de pirotecnia',
      ar: 'احتفالات خالية تماماً من المفرقعات النارية',
    },
    impactNote: {
      en: 'Estimate: prevents ~8.0 g/day averaged acute heavy-metal PM spike',
      hi: 'अनुमान: ~8.0 g/दिन भारी-धातु युक्त तीखे स्मॉग पीक को रोकता है',
      es: 'Estimación: evita ~8.0 g/día de picos agudos de PM',
      ar: 'تقدير: يمنع ~8.0 غ/يوم من ذروات الجسيمات السامة الحادة',
    },
  },
] as const;

/** Aggregated daily CO2e and PM2.5 savings across participating households. */
export interface CommunityPledgeTotals {
  pledgeCount: number;
  households: number;
  totalCo2SavedGramsDay: number;
  totalPm25AvertedGramsDay: number;
}

/** Sums daily community emissions and particulate savings scaled across households. */
export function calculateCommunityPledgeTotals(
  selectedIds: readonly string[],
  participatingHouseholds = 1,
): CommunityPledgeTotals {
  const unique = new Set(selectedIds);
  const households = Math.max(1, Math.min(500, Math.round(participatingHouseholds)));
  let co2 = 0;
  let pm = 0;

  for (const pledge of COMMUNITY_PLEDGES) {
    if (unique.has(pledge.id)) {
      co2 += pledge.co2SavedGramsPerDay;
      pm += pledge.pm25AvertedGramsPerDay;
    }
  }

  return {
    pledgeCount: unique.size,
    households,
    totalCo2SavedGramsDay: Math.round(co2 * households),
    totalPm25AvertedGramsDay: Number((pm * households).toFixed(1)),
  };
}
