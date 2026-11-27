import type { GeminiPlanPayload } from '@airwise/shared';
import type { FallbackContext } from './en.js';

export function buildArFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
  const {
    locationLabel,
    aqiText,
    pmText,
    windText,
    categoryLabel,
    categorySummary,
    bestWindowText,
    isLive,
    isSevere,
    isModerateOrBetter,
    hasSensitiveMember,
    profile,
    pm25,
    wind,
  } = ctx;

  return {
    today_snapshot: {
      aqi_category: `${categoryLabel} (US AQI ${aqiText})`,
      plain_language_meaning: isLive
        ? `في ${locationLabel}، يبلغ مؤشر US AQI المباشر ${aqiText} مع PM2.5 بمقدار ${pmText} ورياح ${windText}. ${categorySummary}`
        : `تعذر الوصول للبيانات المباشرة لـ ${locationLabel}، لذا تعتمد الخطة على قراءات تقديرية (${aqiText}). ${categorySummary}`,
      who_is_most_at_risk: [
        'المصابون بالربو أو الحساسية أو أمراض القلب والرئة',
        'الأطفال الصغار وكبار السن (+65)',
        'المتنقلون سيراً أو على الدراجات النارية والهوائية',
      ],
      key_pollutant_driver:
        pm25 !== null
          ? `الجسيمات الدقيقة PM2.5 (${pmText})${wind !== null && wind < 8 ? ' محتبسة قرب الأرض بسبب هدوء الرياح والانقلاب الشتوي' : ''}`
          : 'عوادم المركبات والركود الشتوي',
      medical_disclaimer:
        'هذه إرشادات معلوماتية وليست تشخيصاً طبياً. استشر طبيباً مختصاً لحالات الربو أو الأعراض المستمرة.',
    },
    daily_routine: {
      morning: {
        period: 'morning',
        time_window: '06:00–10:30 ص',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: isSevere
          ? 'تجنب الأنشطة الخارجية غير الضرورية، وارتدِ كمامة N95/FFP2 محكمة عند التنقل.'
          : 'احمل كمامة N95/FFP2 قرب الطرق المزدحمة.',
        route_and_commute:
          profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk'
            ? 'اختر الشوارع السكنية الهادئة وتجنب الوقوف خلف حافلات الديزل.'
            : 'أغلق النوافذ وشغّل تدوير الهواء الداخلي في السيارة.',
        tips: [
          {
            id: 'morning-shift-window',
            title: 'انقل المشي والمهام الصباحية إلى نافذة الظهيرة الأنظف',
            action: `الانقلاب الحراري الصباحي يحبس الدخان؛ أجّل النشاط الخارجي إلى ${bestWindowText}.`,
            why_it_matters: 'الهواء البارد يحجز الانبعاثات عند مستوى التنفس حتى دفء الظهيرة.',
            estimated_impact: 'تقدير: تجنب ذروة الصباح يخفض التعرض الخارجي لـ PM2.5 بنحو ~25–30%.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'avoid_peak_outdoor',
          },
        ],
      },
      afternoon: {
        period: 'afternoon',
        time_window: bestWindowText,
        outdoor_safety: isSevere ? 'limit' : 'safe',
        mask_guidance:
          hasSensitiveMember || isSevere
            ? 'ينبغي للفئات الحساسة تقصير الخروج وارتداء N95 حتى وقت الظهيرة.'
            : 'أنجز المهام الضرورية الآن وارتدِ N95 في المناطق المغبرة.',
        route_and_commute: 'أتمم المهام الأساسية والتهوية القصيرة خلال هذه النافذة الأقل تلوثاً.',
        tips: [
          {
            id: 'afternoon-n95-mask',
            title: 'استبدل الكمامات القماشية بكمامة N95/FFP2 محكمة',
            action: 'ثبّت مشبك الأنف جيداً وتأكد من عدم تسرب الهواء من الجوانب.',
            why_it_matters: 'الكمامات القماشية لا تمنع الجسيمات الدقيقة PM2.5.',
            estimated_impact: 'تقدير: كمامة N95 المحكمة ترشّح ~75% من PM2.5 في التنقل.',
            cost_level: 'under_500_inr',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'n95_mask',
          },
        ],
      },
      evening: {
        period: 'evening',
        time_window: '05:30–10:00 م',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: 'يرتفع PM2.5 سريعاً بعد الغروب؛ ارتدِ N95 عند الخروج.',
        route_and_commute: 'تجنب التقاطعات المزدحمة ليلاً واستخدم المترو أو مشاركة السيارة.',
        tips: [
          {
            id: 'evening-seal-gaps',
            title: 'أغلق النوافذ عند الغسق وسُدّ فجوات الأبواب',
            action: 'أغلق النوافذ قبل 5:30 م وضع منشفة مبللة أو شريط عزل أسفل الأبواب.',
            why_it_matters: 'الضباب الدخاني الليلي يتسرب عبر الشقوق الصغيرة إلى الغرف.',
            estimated_impact: 'تقدير: إغلاق الفجوات يقلل تسرب الدخان ليلاً بنسبة ~20–25%.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'seal_drafts',
          },
        ],
      },
    },
    indoor_hacks: [
      {
        id: 'hack-wet-mop',
        title: 'المسح الرطب للأرضيات بدلاً من الكنس الجاف',
        action: 'استخدم ممسحة رطبة من الألياف الدقيقة بدلاً من المكنسة الجافة.',
        why_it_matters: 'الكنس الجاف يثير الغبار المستقر ويعيده إلى مستوى التنفس.',
        estimated_impact: 'تقدير: يخفض تطاير الغبار الداخلي بنحو ~15%.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'wet_mop',
      },
      {
        id: 'hack-cooking-exhaust',
        title: 'تشغيل شفاط المطبخ وتجنب البخور واللفائف',
        action: 'شغّل الشفاط أثناء الطهي وغطِّ الأواني وتجنب البخور أو طارد البعوض الدخاني.',
        why_it_matters: 'دخان الطهي يرفع PM2.5 داخل المنزل فوق مستويات التلوث الخارجي.',
        estimated_impact: 'تقدير: يقلل ذروات PM2.5 أثناء الطهي بنحو ~18%.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'kitchen_exhaust',
      },
      {
        id: 'hack-purifier-or-crbox',
        title: profile.homeType.hasAirPurifier
          ? 'تحسين موقع منقي HEPA وتنظيف الفلتر الأولي'
          : 'بناء فلتر منزلي اقتصادي Corsi-Rosenthal',
        action: profile.homeType.hasAirPurifier
          ? 'ضع المنقي على بُعد 30 سم من الجدار في غرفة النوم مع إغلاق الأبواب ونظف الفلتر الأولي.'
          : 'ثبّت 4 فلاتر MERV-13 على مروحة صندوقية بشريط لاصق لتنقية غرفة النوم.',
        why_it_matters: 'الترشيح الميكانيكي هو الوسيلة الفعالة لإزالة جسيمات PM2.5 الدقيقة.',
        estimated_impact: 'تقدير: يخفض PM2.5 في الغرفة المغلقة بنحو ~45–50%.',
        cost_level: profile.homeType.hasAirPurifier ? 'free' : 'purifier_level',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      },
      {
        id: 'hack-plants-caveat',
        title: 'حقيقة علمية حول النباتات المنزلية',
        action: 'النباتات مريحة نفسياً لكنها لا تنقي الضباب الدخاني؛ اعتمد على العزل وفلاتر HEPA.',
        why_it_matters: 'تُظهر الدراسات أن النباتات المنزلية تزيل قدراً ضئيلاً جداً من PM2.5.',
        estimated_impact: 'تقدير: أثر شبه معدوم (~0%) على PM2.5.',
        cost_level: 'under_500_inr',
        effort_level: 'low',
        impact_tier: 'low',
        impact_action_key: 'general',
      },
    ],
    sustainable_alternatives: [
      {
        id: 'sustain-metro-carpool',
        title: 'التحول من السيارة الخاصة إلى المترو أو الحافلة أو المشاركة',
        action: `استبدل رحلتك البالغة ${profile.commuteDistanceKm} كم بالمترو أو الحافلة أو المشاركة 3+ أيام أسبوعياً.`,
        why_it_matters: 'يقلل انبعاثات NO₂ والجسيمات عند مستوى المشاة.',
        estimated_impact: `تقدير: تحويل ${profile.commuteDistanceKm * 2} كم ذهاباً وإياباً من السيارة للمترو يوفر ~${Math.round(profile.commuteDistanceKm * 2 * 146)} غ CO₂e/يوم.`,
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'commute_shift_metro_bus',
      },
      {
        id: 'sustain-clean-fuel-no-burn',
        title: 'استخدام وقود طهي نظيف ومنع الحرق المكشوف',
        action: 'حوّل الأوراق الجافة إلى سماد بدلاً من حرقها واستخدم الغاز أو الحث الكهربائي.',
        why_it_matters: 'الحرق المكشوف يطلق دخاناً ساماً يظل محتبساً طوال الليل.',
        estimated_impact: 'تقدير: تجنب الحرق يوفر ~180 غ CO₂e و~4.5 غ PM محلي يومياً.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
    ],
    community_actions: [
      {
        id: 'comm-guard-heaters',
        title: 'توفير مدافئ كهربائية لحراس الحي بدلاً من إشعال الخشب',
        action: 'اطلب من جمعية الحي استبدال نيران الخشب الليلية بمدافئ كهربائية آمنة.',
        why_it_matters: 'نيران البوابات تدخل الدخان مباشرة إلى الطوابق الأرضية.',
        estimated_impact: 'تقدير: يزيل أعمدة الدخان الليلية المحلية.',
        cost_level: 'under_500_inr',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
      {
        id: 'comm-school-sweeping',
        title: 'الكنس الرطب ونقل طوابير المدارس للداخل في أيام التلوث',
        action: 'رش الممرات بالماء قبل كنسها ونقل أنشطة المدارس للداخل فوق AQI 200.',
        why_it_matters: 'الأطفال يتنفسون هواءً أكثر لكل كغ من الوزن، والغبار يرفع PM10.',
        estimated_impact: 'تقدير: يخفض سحب الغبار النهارية وتعرض الأطفال.',
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'medium',
        impact_action_key: 'wet_mop',
      },
    ],
  };
}

