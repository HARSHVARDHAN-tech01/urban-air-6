import type { Locale } from './types.js';

/** Room geometry and target air-change rate inputs for CADR clearance math. */
export interface CadrInput {
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  targetAch: number;
  purifierCadrCfm?: number;
}

/** Computed required CADR (CFM and m3/h) and particulate clearance decay times. */
export interface CadrResult {
  volumeFt3: number;
  volumeM3: number;
  requiredCadrCfm: number;
  requiredCadrM3h: number;
  effectiveCadrCfm: number;
  minutesToClear90Pct: number;
  minutesToClear95Pct: number;
  recommendedUnitCount: number;
}

/** Localized bill-of-materials entry for building a DIY Corsi-Rosenthal filter cube. */
export interface CorsiMaterialItem {
  name: Record<Locale, string>;
  approxCostInr: number;
  note: Record<Locale, string>;
}

/**
 * Pure CADR & air-exchange clearance calculator using standard AHAM room volume formulas:
 *   Required CADR (CFM) = (Volume in ft³ × Target ACH) / 60
 *   Time to clear 90% = (Volume in ft³ / Effective CADR) × ln(10)
 */
export function calculateCadrNeeds(input: CadrInput): CadrResult {
  const length = Math.max(4, Math.min(100, input.lengthFt));
  const width = Math.max(4, Math.min(100, input.widthFt));
  const height = Math.max(7, Math.min(20, input.heightFt));
  const ach = Math.max(2, Math.min(8, input.targetAch));

  const volumeFt3 = Math.round(length * width * height);
  const volumeM3 = Number((volumeFt3 * 0.0283168).toFixed(1));

  const requiredCadrCfm = Math.max(10, Math.round((volumeFt3 * ach) / 60));
  const requiredCadrM3h = Math.round(requiredCadrCfm * 1.699);

  const effectiveCadrCfm = Math.max(
    25,
    Math.round(
      input.purifierCadrCfm && input.purifierCadrCfm > 0 ? input.purifierCadrCfm : requiredCadrCfm,
    ),
  );

  // Exponential decay t = -(V / Q) * ln(1 - fraction)
  const minutesToClear90Pct = Math.max(1, Math.round((volumeFt3 / effectiveCadrCfm) * Math.LN10));
  const minutesToClear95Pct = Math.max(
    1,
    Math.round((volumeFt3 / effectiveCadrCfm) * Math.log(20)),
  );
  const recommendedUnitCount = Math.max(1, Math.ceil(requiredCadrCfm / 250));

  return {
    volumeFt3,
    volumeM3,
    requiredCadrCfm,
    requiredCadrM3h,
    effectiveCadrCfm,
    minutesToClear90Pct,
    minutesToClear95Pct,
    recommendedUnitCount,
  };
}

/** DIY Corsi-Rosenthal cube components with localized labels and INR cost estimates. */
export const CORSI_ROSENTHAL_MATERIALS: readonly CorsiMaterialItem[] = [
  {
    name: {
      en: '20-inch (50 cm) standard box fan',
      hi: '20-इंच (50 सेमी) बॉक्स फ़ैन',
      es: 'Ventilador de caja estándar de 50 cm',
      ar: 'مروحة صندوقية قياس 50 سم',
    },
    approxCostInr: 1800,
    note: {
      en: 'High-airflow square fan with flat front grille',
      hi: 'सपाट ग्रिल वाला तेज हवा देने वाला चौकोर पंखा',
      es: 'Ventilador cuadrado de alto flujo',
      ar: 'مروحة مربعة ذات تدفق هواء عالٍ',
    },
  },
  {
    name: {
      en: '4× MERV-13 pleated filters (20×20×1 in) or HEPA panels',
      hi: '4× MERV-13 फ़िल्टर या HEPA पैनल (20×20×1 इंच)',
      es: '4 filtros MERV-13 plisados (50×50×2.5 cm)',
      ar: '4 فلاتر MERV-13 مطوية (50×50×2.5 سم)',
    },
    approxCostInr: 2200,
    note: {
      en: 'Builds a 4-sided filter cube with low airflow resistance',
      hi: 'कम दबाव और अधिक शुद्ध हवा के लिए 4-तरफ़ा क्यूब',
      es: 'Forma un cubo de 4 lados de baja resistencia',
      ar: 'تشكل مكعباً من 4 جوانب بمقاومة هواء منخفضة',
    },
  },
  {
    name: {
      en: 'Cardboard base & fan shroud + wide duct tape',
      hi: 'कार्डबोर्ड बेस व श्राउड + चौड़ा डक्ट टेप',
      es: 'Base/cubierta de cartón y cinta adhesiva ancha',
      ar: 'قاعدة وغطاء من الكرتون وشريط لاصق عريض',
    },
    approxCostInr: 250,
    note: {
      en: 'Seals edges tightly so polluted air cannot bypass filters',
      hi: 'किनारों को सील करता है ताकि गंदी हवा बाहर से न निकले',
      es: 'Sella los bordes para evitar fugas de aire sin filtrar',
      ar: 'يغلق الحواف بإحكام لمنع تسرب الهواء غير المفلتر',
    },
  },
] as const;
