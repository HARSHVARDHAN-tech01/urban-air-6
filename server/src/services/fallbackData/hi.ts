import type { GeminiPlanPayload } from '@airwise/shared';
import type { FallbackContext } from './en.js';

export function buildHiFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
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
        ? `${locationLabel} में अभी US AQI ${aqiText} और PM2.5 ${pmText} है (हवा की गति ${windText})। ${categorySummary}`
        : `${locationLabel} के लिए लाइव डेटा उपलब्ध न होने के कारण सैंपल रीडिंग (${aqiText}) पर आधारित योजना दी गई है। ${categorySummary}`,
      who_is_most_at_risk: [
        'अस्थमा, ब्रोंकाइटिस या हृदय/फेफड़ों के रोग वाले लोग',
        'छोटे बच्चे और 60+ आयु के बुजुर्ग',
        'दोपहिया या पैदल यात्री',
      ],
      key_pollutant_driver:
        pm25 !== null
          ? `सूक्ष्म कण PM2.5 (${pmText})${wind !== null && wind < 8 ? ' — धीमी हवा और ठंड से धुआँ ज़मीन के पास फँसा है' : ''}`
          : 'शहरी वाहन धुआँ और मौसमी धूल',
      medical_disclaimer:
        'यह केवल सामान्य मार्गदर्शन है, चिकित्सीय सलाह नहीं। अस्थमा या सांस की तकलीफ होने पर डॉक्टर से सलाह लें।',
    },
    daily_routine: {
      morning: {
        period: 'morning',
        time_window: '06:00–10:30',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: isSevere
          ? 'बाहर निकलना टालें; जरूरी यात्रा में अच्छी फिटिंग वाला N95/FFP2 मास्क पहनें।'
          : 'मुख्य सड़कों के पास N95 मास्क रखें।',
        route_and_commute:
          profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk'
            ? 'मुख्य चौराहों के बजाय शांत अंदरूनी गलियों का रास्ता चुनें।'
            : 'गाड़ी की खिड़कियाँ बंद रखें और री-सर्कुलेशन मोड चालू रखें।',
        tips: [
          {
            id: 'morning-delay-outdoor',
            title: 'सुबह की सैर/खेल को दोपहर में शिफ्ट करें',
            action: `सुबह थर्मल इनवर्जन में स्मॉग घना रहता है। बाहरी व्यायाम ${bestWindowText} के बीच करें।`,
            why_it_matters: 'ठंडी हवा प्रदूषकों को सांस लेने की ऊंचाई पर रोक लेती है।',
            estimated_impact: 'अनुमान: पीक स्मॉग घंटों से बचने पर बाहरी PM2.5 जोखिम में ~25–30% कमी।',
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
            ? 'संवेदनशील सदस्य कम समय के लिए ही निकलें और सड़क पर N95 पहनें।'
            : 'जरूरी काम इस समय निपटाएं और धूल वाले रास्तों पर N95 पहनें।',
        route_and_commute: 'दिन के सबसे साफ घंटों में जरूरी बाहरी काम पूरे करें।',
        tips: [
          {
            id: 'afternoon-n95-fit',
            title: 'यात्रा में सही फिटिंग का N95/FFP2 मास्क पहनें',
            action: 'नाक की क्लिप दबाकर अच्छी तरह सील करें ताकि किनारों से हवा न घुसे।',
            why_it_matters: 'कपड़े के मास्क बारीक PM2.5 कणों को नहीं रोक पाते।',
            estimated_impact: 'अनुमान: सही फिटिंग वाला N95 बाहरी कणों को ~75% तक रोकता है।',
            cost_level: 'under_500_inr',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'n95_mask',
          },
        ],
      },
      evening: {
        period: 'evening',
        time_window: '17:30–22:00',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: 'सूर्यास्त के बाद फिर धुआँ बढ़ता है; बाहर निकलने पर N95 पहनें।',
        route_and_commute: 'भीड़भाड़ वाले चौराहों से बचें और मेट्रो या साझा सवारी अपनाएं।',
        tips: [
          {
            id: 'evening-seal-home',
            title: 'सूर्यास्त से पहले खिड़की-दरवाजे सील करें',
            action: 'शाम 5:30 बजे तक खिड़कियाँ बंद कर दरवाजों के नीचे गीला तौलिया/ड्राफ्ट-स्टॉपर लगाएं।',
            why_it_matters: 'रात की ठंड के साथ बाहरी PM2.5 दरारों से घर में घुसता है।',
            estimated_impact: 'अनुमान: रात में घर के अंदर धुंध का प्रवेश ~20–25% कम होता है।',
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
        title: 'सूखी झाड़ू की जगह गीला पोंछा लगाएं',
        action: 'फर्श और फर्नीचर पर हल्के गीले माइक्रोफाइबर पोंछे से सफाई करें।',
        why_it_matters: 'सूखी झाड़ू से जमी हुई धूल फिर से हवा में उड़ती है।',
        estimated_impact: 'अनुमान: घर के अंदर धूल उड़ने में ~15% कमी।',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'wet_mop',
      },
      {
        id: 'hack-kitchen-exhaust',
        title: 'खाना बनाते समय चिमनी/एग्जॉस्ट चलाएं',
        action: 'तलने या तड़का लगाने में एग्जॉस्ट फैन चालू रखें और धूपबत्ती/कॉइल से बचें।',
        why_it_matters: 'रसोई का धुआँ बंद कमरे में PM2.5 को बहुत बढ़ा सकता है।',
        estimated_impact: 'अनुमान: कुकिंग धुएं के पीक में ~18% कमी।',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'kitchen_exhaust',
      },
      {
        id: 'hack-corsi-rosenthal',
        title: profile.homeType.hasAirPurifier
          ? 'मौजूदा HEPA प्यूरीफायर की सही प्लेसमेंट'
          : 'किफ़ायती DIY Corsi-Rosenthal बॉक्स एयर क्लीनर',
        action: profile.homeType.hasAirPurifier
          ? 'प्यूरीफायर को दीवार से 30 सेमी दूर रखें और हर 2 हफ्ते में प्री-फिल्टर साफ करें।'
          : 'बॉक्स फैन पर 4 MERV-13 फ़िल्टर टेप कर बंद बेडरूम के लिए कम खर्च फ़िल्टर बनाएं।',
        why_it_matters: 'मैकेनिकल फ़िल्टरेशन ही बंद कमरे से सूक्ष्म PM2.5 हटाता है।',
        estimated_impact: 'अनुमान: बंद कमरे में PM2.5 स्तर में ~45–50% कमी।',
        cost_level: profile.homeType.hasAirPurifier ? 'free' : 'purifier_level',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      },
      {
        id: 'hack-plants-honest',
        title: 'इनडोर पौधों के बारे में वैज्ञानिक सच्चाई',
        action: 'पौधे सुकून देते हैं पर मुख्य एयर फ़िल्टर नहीं हैं; सीलिंग और फ़िल्टरेशन पर निर्भर रहें।',
        why_it_matters: 'गंभीर शहरी PM2.5 स्मॉग साफ करने में गमले के पौधों का असर नगण्य होता है।',
        estimated_impact: 'अनुमान: सीधे PM2.5 घटाने में ~0% असर।',
        cost_level: 'under_500_inr',
        effort_level: 'low',
        impact_tier: 'low',
        impact_action_key: 'general',
      },
    ],
    sustainable_alternatives: [
      {
        id: 'sustain-metro-bus',
        title: 'निजी कार/दोपहिया के बजाय मेट्रो, बस या कारपूल',
        action: `अपनी ${profile.commuteDistanceKm} किमी यात्रा को सप्ताह में 3+ दिन मेट्रो या बस पर शिफ्ट करें।`,
        why_it_matters: 'साझा वाहन प्रति यात्री धुआँ और सड़क के पास का प्रदूषण घटाते हैं।',
        estimated_impact: `अनुमान: ${profile.commuteDistanceKm * 2} किमी कार यात्रा बदलने पर ~${Math.round(profile.commuteDistanceKm * 2 * 146)} g CO₂e/दिन की बचत।`,
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'commute_shift_metro_bus',
      },
      {
        id: 'sustain-no-burning',
        title: 'LPG/इंडक्शन अपनाएं और खुले में कचरा न जलाएं',
        action: 'सूखे पत्ते खाद में बदलें और लकड़ी/कचरा जलाने से बचें।',
        why_it_matters: 'खुला दहन रात भर जहरीला PM2.5 धुआँ फैलाता है।',
        estimated_impact: 'अनुमान: प्रति परिवार ~180g CO₂e व ~4.5g स्थानीय PM/दिन की बचत।',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
    ],
    community_actions: [
      {
        id: 'comm-guard-heaters',
        title: 'RWA सुरक्षा गार्डों को लकड़ी के बजाय इलेक्ट्रिक हीटर',
        action: 'सोसाइटी गेट पर अलाव की जगह सुरक्षित इलेक्ट्रिक हीटर की व्यवस्था करें।',
        why_it_matters: 'गेट का धुआँ निचली मंजिलों में भर जाता है।',
        estimated_impact: 'अनुमान: कॉलोनी के गेट पर रात का धुआँ समाप्त होता है।',
        cost_level: 'under_500_inr',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
      {
        id: 'comm-water-sprinkle',
        title: 'गीली सफाई और स्कूल इनडोर असेंबली',
        action: 'पार्किंग में झाड़ू से पहले पानी छिड़काव और उच्च AQI दिनों में इनडोर असेंबली रखें।',
        why_it_matters: 'बच्चे खेलते समय तेज़ सांस लेते हैं और सड़क की धूल PM10 बढ़ाती है।',
        estimated_impact: 'अनुमान: उड़ती धूल और बच्चों के जोखिम में बड़ी कमी।',
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'medium',
        impact_action_key: 'wet_mop',
      },
    ],
  };
}

