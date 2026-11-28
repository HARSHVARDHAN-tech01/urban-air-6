import type { GeminiPlanPayload } from '@airwise/shared';
import {
  buildFallbackPayloadFromCopy,
  type FallbackContext,
  type FallbackLocaleCopy,
} from './builder.js';

const AR_COPY: FallbackLocaleCopy = {
  snapshot: {
    liveMeaning:
      'في {locationLabel}، يبلغ مؤشر US AQI المباشر {aqiText} مع PM2.5 بمقدار {pmText} ورياح {windText}. {categorySummary}',
    offlineMeaning:
      'تعذر الوصول للبيانات المباشرة لـ {locationLabel}، لذا تعتمد الخطة على قراءات تقديرية ({aqiText}). {categorySummary}',
    whoIsMostAtRisk: [
      'المصابون بالربو أو الحساسية أو أمراض القلب والرئة',
      'الأطفال الصغار وكبار السن (+65)',
      'المتنقلون سيراً أو على الدراجات النارية والهوائية',
    ],
    driverPmWithWind:
      'الجسيمات الدقيقة PM2.5 ({pmText}) محتبسة قرب الأرض بسبب هدوء الرياح والانقلاب الشتوي',
    driverPmOnly: 'الجسيمات الدقيقة PM2.5 ({pmText})',
    driverDefault: 'عوادم المركبات والركود الشتوي',
    medicalDisclaimer:
      'هذه إرشادات معلوماتية وليست تشخيصاً طبياً. استشر طبيباً مختصاً لحالات الربو أو الأعراض المستمرة.',
  },
  routine: {
    morningWindow: '06:00–10:30 ص',
    eveningWindow: '05:30–10:00 م',
    morningMaskSevere: 'تجنب الأنشطة الخارجية غير الضرورية، وارتدِ كمامة N95/FFP2 محكمة عند التنقل.',
    morningMaskDefault: 'احمل كمامة N95/FFP2 قرب الطرق المزدحمة.',
    routeTwoWheelerOrWalk: 'اختر الشوارع السكنية الهادئة وتجنب الوقوف خلف حافلات الديزل.',
    routeVehicle: 'أغلق النوافذ وشغّل تدوير الهواء الداخلي في السيارة.',
    afternoonMaskSensitiveOrSevere:
      'ينبغي للفئات الحساسة تقصير الخروج وارتداء N95 حتى وقت الظهيرة.',
    afternoonMaskDefault: 'أنجز المهام الضرورية الآن وارتدِ N95 في المناطق المغبرة.',
    afternoonRoute: 'أتمم المهام الأساسية والتهوية القصيرة خلال هذه النافذة الأقل تلوثاً.',
    eveningMask: 'يرتفع PM2.5 سريعاً بعد الغروب؛ ارتدِ N95 عند الخروج.',
    eveningRoute: 'تجنب التقاطعات المزدحمة ليلاً واستخدم المترو أو مشاركة السيارة.',
    morningTip: {
      id: 'morning-shift-window',
      title: 'انقل المشي والمهام الصباحية إلى نافذة الظهيرة الأنظف',
      action: 'الانقلاب الحراري الصباحي يحبس الدخان؛ أجّل النشاط الخارجي إلى {bestWindowText}.',
      why_it_matters: 'الهواء البارد يحجز الانبعاثات عند مستوى التنفس حتى دفء الظهيرة.',
      estimated_impact: 'تقدير: تجنب ذروة الصباح يخفض التعرض الخارجي لـ PM2.5 بنحو ~25–30%.',
    },
    afternoonTip: {
      id: 'afternoon-n95-mask',
      title: 'استبدل الكمامات القماشية بكمامة N95/FFP2 محكمة',
      action: 'ثبّت مشبك الأنف جيداً وتأكد من عدم تسرب الهواء من الجوانب.',
      why_it_matters: 'الكمامات القماشية لا تمنع الجسيمات الدقيقة PM2.5.',
      estimated_impact: 'تقدير: كمامة N95 المحكمة ترشّح ~75% من PM2.5 في التنقل.',
    },
    eveningTip: {
      id: 'evening-seal-gaps',
      title: 'أغلق النوافذ عند الغسق وسُدّ فجوات الأبواب',
      action: 'أغلق النوافذ قبل 5:30 م وضع منشفة مبللة أو شريط عزل أسفل الأبواب.',
      why_it_matters: 'الضباب الدخاني الليلي يتسرب عبر الشقوق الصغيرة إلى الغرف.',
      estimated_impact: 'تقدير: إغلاق الفجوات يقلل تسرب الدخان ليلاً بنسبة ~20–25%.',
    },
  },
  indoorHacks: {
    wetMop: {
      id: 'hack-wet-mop',
      title: 'المسح الرطب للأرضيات بدلاً من الكنس الجاف',
      action: 'استخدم ممسحة رطبة من الألياف الدقيقة بدلاً من المكنسة الجافة.',
      why_it_matters: 'الكنس الجاف يثير الغبار المستقر ويعيده إلى مستوى التنفس.',
      estimated_impact: 'تقدير: يخفض تطاير الغبار الداخلي بنحو ~15%.',
    },
    kitchenExhaust: {
      id: 'hack-cooking-exhaust',
      title: 'تشغيل شفاط المطبخ وتجنب البخور واللفائف',
      action: 'شغّل الشفاط أثناء الطهي وغطِّ الأواني وتجنب البخور أو طارد البعوض الدخاني.',
      why_it_matters: 'دخان الطهي يرفع PM2.5 داخل المنزل فوق مستويات التلوث الخارجي.',
      estimated_impact: 'تقدير: يقلل ذروات PM2.5 أثناء الطهي بنحو ~18%.',
    },
    purifierOptimize: {
      id: 'hack-purifier-or-crbox',
      title: 'تحسين موقع منقي HEPA وتنظيف الفلتر الأولي',
      action:
        'ضع المنقي على بُعد 30 سم من الجدار في غرفة النوم مع إغلاق الأبواب ونظف الفلتر الأولي.',
      why_it_matters: 'الترشيح الميكانيكي هو الوسيلة الفعالة لإزالة جسيمات PM2.5 الدقيقة.',
      estimated_impact: 'تقدير: يخفض PM2.5 في الغرفة المغلقة بنحو ~45–50%.',
    },
    purifierDiy: {
      id: 'hack-purifier-or-crbox',
      title: 'بناء فلتر منزلي اقتصادي Corsi-Rosenthal',
      action: 'ثبّت 4 فلاتر MERV-13 على مروحة صندوقية بشريط لاصق لتنقية غرفة النوم.',
      why_it_matters: 'الترشيح الميكانيكي هو الوسيلة الفعالة لإزالة جسيمات PM2.5 الدقيقة.',
      estimated_impact: 'تقدير: يخفض PM2.5 في الغرفة المغلقة بنحو ~45–50%.',
    },
    plantsCaveat: {
      id: 'hack-plants-caveat',
      title: 'حقيقة علمية حول النباتات المنزلية',
      action: 'النباتات مريحة نفسياً لكنها لا تنقي الضباب الدخاني؛ اعتمد على العزل وفلاتر HEPA.',
      why_it_matters: 'تُظهر الدراسات أن النباتات المنزلية تزيل قدراً ضئيلاً جداً من PM2.5.',
      estimated_impact: 'تقدير: أثر شبه معدوم (~0%) على PM2.5.',
    },
  },
  sustainable: {
    metroCarpool: {
      id: 'sustain-metro-carpool',
      title: 'التحول من السيارة الخاصة إلى المترو أو الحافلة أو المشاركة',
      action:
        'استبدل رحلتك البالغة {distanceKm} كم بالمترو أو الحافلة أو المشاركة 3+ أيام أسبوعياً.',
      why_it_matters: 'يقلل انبعاثات NO₂ والجسيمات عند مستوى المشاة.',
      estimated_impact:
        'تقدير: تحويل {roundTripKm} كم ذهاباً وإياباً من السيارة للمترو يوفر ~{co2Saved} غ CO₂e/يوم.',
    },
    cleanFuelNoBurn: {
      id: 'sustain-clean-fuel-no-burn',
      title: 'استخدام وقود طهي نظيف ومنع الحرق المكشوف',
      action: 'حوّل الأوراق الجافة إلى سماد بدلاً من حرقها واستخدم الغاز أو الحث الكهربائي.',
      why_it_matters: 'الحرق المكشوف يطلق دخاناً ساماً يظل محتبساً طوال الليل.',
      estimated_impact: 'تقدير: تجنب الحرق يوفر ~180 غ CO₂e و~4.5 غ PM محلي يومياً.',
    },
  },
  community: {
    guardHeaters: {
      id: 'comm-guard-heaters',
      title: 'توفير مدافئ كهربائية لحراس الحي بدلاً من إشعال الخشب',
      action: 'اطلب من جمعية الحي استبدال نيران الخشب الليلية بمدافئ كهربائية آمنة.',
      why_it_matters: 'نيران البوابات تدخل الدخان مباشرة إلى الطوابق الأرضية.',
      estimated_impact: 'تقدير: يزيل أعمدة الدخان الليلية المحلية.',
    },
    sweepingAssemblies: {
      id: 'comm-school-sweeping',
      title: 'الكنس الرطب ونقل طوابير المدارس للداخل في أيام التلوث',
      action: 'رش الممرات بالماء قبل كنسها ونقل أنشطة المدارس للداخل فوق AQI 200.',
      why_it_matters: 'الأطفال يتنفسون هواءً أكثر لكل كغ من الوزن، والغبار يرفع PM10.',
      estimated_impact: 'تقدير: يخفض سحب الغبار النهارية وتعرض الأطفال.',
    },
  },
};

/** Builds the deterministic Arabic fallback action plan from live or offline context. */
export function buildArFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
  return buildFallbackPayloadFromCopy(ctx, AR_COPY);
}
