import {
  getAqiCategory,
  prioritizeTipsByEfficiency,
  resolveEffectiveAqi,
  type AirQualityData,
  type AirWisePlan,
  type GeminiPlanPayload,
  type Locale,
  type UserProfile,
} from '@airwise/shared';

/**
 * Deterministic, AQI-aware and profile-aware fallback plan generator.
 * Used when GEMINI_API_KEY is unset or when Gemini fails after retries.
 */
export function buildFallbackPlan(
  airQuality: AirQualityData,
  profile: UserProfile,
  notice: string | null = null,
  model = 'deterministic-fallback',
): AirWisePlan {
  const locale = profile.locale;
  const isHi = locale === 'hi';
  const aqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25;
  const wind = airQuality.current.windSpeedKmh;
  const category = getAqiCategory(aqi, pm25);
  const isSevere = (aqi ?? 150) >= 180 || (pm25 ?? 80) >= 100;
  const isModerateOrBetter = (aqi ?? 150) <= 100;
  const hasSensitiveMember =
    profile.healthSensitivities.some((s) => s !== 'none') ||
    profile.householdType === 'family_with_kids' ||
    profile.householdType === 'elderly_members';

  const bestWindowText = airQuality.bestOutdoorWindow
    ? `${airQuality.bestOutdoorWindow.startHour}–${airQuality.bestOutdoorWindow.endHour}`
    : isHi
      ? '13:00–16:00'
      : '1:00 PM–4:00 PM';

  const locationLabel = `${airQuality.location.name}, ${airQuality.location.country}`;
  const aqiText = aqi !== null ? String(aqi) : isHi ? 'उपलब्ध नहीं' : 'unavailable';
  const pmText = pm25 !== null ? `${pm25} µg/m³` : isHi ? 'उपलब्ध नहीं' : 'unavailable';
  const windText = wind !== null ? `${wind} km/h` : isHi ? 'अज्ञात' : 'unknown';

  const payload: GeminiPlanPayload = isHi
    ? {
        today_snapshot: {
          aqi_category: `${category.label.hi} (US AQI ${aqiText})`,
          plain_language_meaning: airQuality.isLive
            ? `${locationLabel} में अभी US AQI ${aqiText} और PM2.5 ${pmText} है (हवा की गति ${windText})। ${category.summary.hi}`
            : `${locationLabel} के लिए लाइव डेटा उपलब्ध न होने के कारण अनुमानित/सैंपल रीडिंग (${aqiText}) के आधार पर सुरक्षा योजना दी गई है। ${category.summary.hi}`,
          who_is_most_at_risk: [
            'अस्थमा, ब्रोंकाइटिस या हृदय/फेफड़ों के रोग वाले लोग',
            'छोटे बच्चे और 60+ आयु के बुजुर्ग',
            'दोपहिया या पैदल यात्रियों जैसे लंबे समय तक बाहर रहने वाले लोग',
          ],
          key_pollutant_driver:
            pm25 !== null
              ? `सूक्ष्म कण PM2.5 (${pmText})${wind !== null && wind < 8 ? ' — धीमी हवा और ठंड से धुआँ ज़मीन के पास फँसा है' : ''}`
              : 'शहरी वाहन धुआँ और मौसमी धूल/धुंध',
          medical_disclaimer:
            'यह केवल सामान्य मार्गदर्शन है, चिकित्सीय सलाह नहीं। अस्थमा, सांस फूलने या सीने में तकलीफ होने पर कृपया डॉक्टर से सलाह लें।',
        },
        daily_routine: {
          morning: {
            period: 'morning',
            time_window: '06:00–10:30',
            outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
            mask_guidance: isSevere
              ? 'बाहर निकलना टालें; जरूरी काम होने पर अच्छी फिटिंग वाला N95/FFP2 मास्क ही पहनें।'
              : 'धूल व धुएं से बचने के लिए N95 मास्क रखें, खासकर मुख्य सड़कों के पास।',
            route_and_commute:
              profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk'
                ? 'मुख्य चौराहों के बजाय शांत अंदरूनी गलियों का रास्ता चुनें; ट्रैफिक सिग्नल पर इंजन बंद रखें।'
                : 'यात्रा के दौरान खिड़कियाँ बंद रखें और कार में री-सर्कुलेशन मोड का उपयोग करें।',
            tips: [
              {
                id: 'morning-delay-outdoor',
                title: 'सुबह की सैर/खेल को दोपहर में शिफ्ट करें',
                action: `सुबह 6–9 बजे ठंड और थर्मल इनवर्जन में स्मॉग सबसे घना रहता है। बाहरी व्यायाम को ${bestWindowText} पर करें या घर के अंदर स्ट्रेचिंग करें।`,
                why_it_matters:
                  'सूर्योदय से पहले ठंडी हवा भारी होकर प्रदूषकों को सांस लेने की ऊंचाई पर रोक लेती है।',
                estimated_impact:
                  'अनुमान: पीक स्मॉग घंटों से बचने पर बाहरी PM2.5 जोखिम में ~25–30% कमी (अनुमानित)।',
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
            mask_guidance: hasSensitiveMember || isSevere
              ? 'संवेदनशील सदस्यों और बच्चों को कम AQI वाले समय में भी लंबी दौड़ से बचाएं; सड़क पर N95 पहनें।'
              : 'लंबी यात्रा में N95 उपयोगी रहता है; पार्क/खुली जगह में हल्की गतिविधि बेहतर है।',
            route_and_commute:
              'दिन के सबसे साफ घंटों में जरूरी बाहरी काम और कम समय के लिए वेंटिलेशन निपटाएं।',
            tips: [
              {
                id: 'afternoon-n95-fit',
                title: 'यात्रा में सही फिटिंग का N95/FFP2 मास्क पहनें',
                action:
                  'कपड़े या सर्जिकल मास्क के बजाय नाक की क्लिप वाला N95/FFP2 मास्क चुनें ताकि किनारों से हवा लीक न हो।',
                why_it_matters:
                  'कपड़े के मास्क PM2.5 जैसे 2.5 माइक्रोन से छोटे कणों को नहीं रोक पाते।',
                estimated_impact:
                  'अनुमान: सही फिटिंग वाला N95 बाहरी कणों के सांस में जाने को ~75% तक कम करता है (अनुमानित)।',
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
            mask_guidance:
              'शाम ढलने के बाद फिर से धुआँ व ट्रैफिक बढ़ता है; बाहरी समय छोटा रखें और N95 पहनें।',
            route_and_commute:
              'पीक आवर्स की भीड़भाड़ वाली सड़कों से बचें; संभव हो तो मेट्रो या साझा सवारी अपनाएं।',
            tips: [
              {
                id: 'evening-seal-home',
                title: 'सूर्यास्त से पहले खिड़की-दरवाजे सील करें',
                action:
                  'शाम 5:30 बजे तक खिड़कियां बंद करें और दरवाजों के निचले हिस्से में गीला तौलिया या ड्राफ्ट-स्टॉपर लगाएं।',
                why_it_matters:
                  'रात की ठंड के साथ बाहरी PM2.5 तेज़ी से बढ़ता है और दरारों से घर में घुसता है।',
                estimated_impact:
                  'अनुमान: दरारें बंद करने से रात के समय घर के अंदर धुंध का प्रवेश ~20–25% कम होता है।',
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
            title: 'सूखी झाड़ू की जगह गीला पोंछा और गीला कपड़ा',
            action:
              'फर्श और फर्नीचर पर सूखी झाड़ू या डस्टर न चलाएं; हल्के गीले पोंछे से सफाई करें।',
            why_it_matters:
              'सूखी झाड़ू से बैठी हुई बारीक धूल और एलर्जन फिर से हवा में उड़कर फेफड़ों तक पहुंचते हैं।',
            estimated_impact:
              'अनुमान: घर के अंदर धूल के दोबारा उड़ने (PM10/PM2.5) में ~15% कमी।',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'wet_mop',
          },
          {
            id: 'hack-kitchen-exhaust',
            title: 'तड़का व खाना बनाते समय चिमनी/एग्जॉस्ट चलाएं',
            action:
              'तलने या तड़का लगाने के दौरान रसोई का एग्जॉस्ट फैन चालू रखें और बर्तन ढककर पकाएं; धूपबत्ती या मच्छर कॉइल से बचें।',
            why_it_matters:
              'बंद रसोई में खाना पकाने और अगरबत्ती/कॉइल से PM2.5 का स्तर बाहरी स्मॉग से भी अधिक हो सकता है।',
            estimated_impact:
              'अनुमान: इनडोर कुकिंग धुएं के पीक में ~18% कमी।',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'kitchen_exhaust',
          },
          {
            id: 'hack-corsi-rosenthal',
            title: profile.homeType.hasAirPurifier
              ? 'मौजूदा HEPA प्यूरीफायर की सही प्लेसमेंट और प्री-फिल्टर सफाई'
              : 'किफ़ायती DIY Corsi-Rosenthal बॉक्स या HEPA फ़िल्टर विकल्प',
            action: profile.homeType.hasAirPurifier
              ? 'प्यूरीफायर को बेडरूम के बीच की ओर दीवार से 30 सेमी दूर रखें, दरवाजे बंद रखें और हर 2 हफ्ते में बाहरी जाली साफ करें।'
              : 'यदि बजट अनुमति दे तो एक स्टैंडर्ड बॉक्स फैन पर MERV-13/HEPA फ़िल्टर टेप से सील करके कम खर्च वाला DIY एयर क्लीनर बना सकते हैं।',
            why_it_matters:
              'मैकेनिकल HEPA/MERV-13 फ़िल्टरेशन ही बंद कमरे में तैरते बारीक PM2.5 को प्रभावी ढंग से हटाता है।',
            estimated_impact:
              'अनुमान: बंद कमरे में PM2.5 स्तर में ~45–50% तक कमी (कमरे के आकार व सीलिंग पर निर्भर)।',
            cost_level: profile.homeType.hasAirPurifier ? 'free' : 'purifier_level',
            effort_level: 'medium',
            impact_tier: 'high',
            impact_action_key: 'corsi_rosenthal_or_purifier',
          },
          {
            id: 'hack-plants-honest',
            title: 'इनडोर पौधों के बारे में वैज्ञानिक सच्चाई',
            action:
              'स्नेक प्लांट या एरेका पाम मन को सुकून और हल्की नमी देते हैं, लेकिन इन्हें मुख्य एयर क्लीनर मानकर न चलें; गीली मिट्टी से फफूंद न बनने दें।',
            why_it_matters:
              'शोध दिखाते हैं कि गंभीर शहरी PM2.5 स्मॉग साफ करने में आम गमले के पौधों का असर नगण्य होता है।',
            estimated_impact:
              'अनुमान: सीधे PM2.5 हटाने में लगभग शून्य प्रभाव — इसलिए सीलिंग और वेंटिलेशन टाइमिंग ही मुख्य रखें।',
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
            action: `अपनी ${profile.commuteDistanceKm} किमी की यात्रा को सप्ताह में 3+ दिन मेट्रो या एसी बस पर शिफ्ट करें, या पड़ोसियों के साथ कारपूल करें।`,
            why_it_matters:
              'मेट्रो और साझा बस प्रति यात्री बहुत कम धुआँ छोड़ती हैं और आपको खुले ट्रैफिक धुएं से भी बचाती हैं।',
            estimated_impact: `अनुमान: ${profile.commuteDistanceKm * 2} किमी आने-जाने को कार से मेट्रो में बदलने पर ~${Math.round(profile.commuteDistanceKm * 2 * 146)}g CO₂e/दिन की बचत।`,
            cost_level: 'free',
            effort_level: 'medium',
            impact_tier: 'high',
            impact_action_key: 'commute_shift_metro_bus',
          },
          {
            id: 'sustain-no-burning',
            title: 'खुले में कचरा, पत्ते या लकड़ी जलाने से बचें',
            action:
              'सर्दियों में सूखे पत्ते या कूड़ा जलाने के बजाय खाद/नगर निगम संग्रह में दें, और खाना पकाने या गर्म रखने के लिए LPG/इंडक्शन/इलेक्ट्रिक हीटर अपनाएं।',
            why_it_matters:
              'एक छोटा सा कचरे का ढेर जलाने से स्थानीय स्तर पर भारी PM2.5 और विषैला धुआँ फैलता है।',
            estimated_impact:
              'अनुमान: प्रति परिवार खुला दहन रोकने से ~180g CO₂e और ~4.5g जहरीले स्थानीय कण/दिन बचते हैं।',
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
            action:
              'अपनी सोसाइटी/RWA में प्रस्ताव रखें कि रात्रि गार्ड लकड़ी-कूड़ा जलाने के बजाय सुरक्षित इलेक्ट्रिक हीटर और थर्मल जैकेट का उपयोग करें।',
            why_it_matters:
              'सर्द रातों में गेट पर जलने वाला धुआँ सीधे निचली मंजिलों और पास के घरों में भर जाता है।',
            estimated_impact:
              'अनुमान: प्रति सोसाइटी गेट के पास रात्रि धुएं में बड़ी स्थानीय कमी।',
            cost_level: 'under_500_inr',
            effort_level: 'medium',
            impact_tier: 'high',
            impact_action_key: 'stop_open_burning',
          },
          {
            id: 'comm-water-sprinkle',
            title: 'सूखी झाड़ू के बजाय पानी छिड़काव और स्कूल एडवाइजरी',
            action:
              'RWA से सुबह पार्किंग में सूखी झाड़ू बंद करवाकर हल्का पानी छिड़काव और पास के स्कूलों में उच्च AQI दिनों में इनडोर असेंबली की मांग करें।',
            why_it_matters:
              'सड़क की धूल शहरी PM10 का बड़ा हिस्सा है, और बच्चे खेलते समय तेज़ सांस लेते हैं।',
            estimated_impact:
              'अनुमान: कॉलोनी में उड़ने वाली धूल और बच्चों के पीक-आवर जोखिम में उल्लेखनीय कमी।',
            cost_level: 'free',
            effort_level: 'medium',
            impact_tier: 'medium',
            impact_action_key: 'wet_mop',
          },
        ],
      }
    : {
        today_snapshot: {
          aqi_category: `${category.label.en} (US AQI ${aqiText})`,
          plain_language_meaning: airQuality.isLive
            ? `In ${locationLabel}, live US AQI is ${aqiText} with PM2.5 at ${pmText} and wind at ${windText}. ${category.summary.en}`
            : `Live telemetry was unavailable for ${locationLabel}, so this guidance uses fallback readings (US AQI ${aqiText}). ${category.summary.en}`,
          who_is_most_at_risk: [
            'People with asthma, COPD, allergies, or cardiovascular conditions',
            'Young children and older adults (65+)',
            'Outdoor commuters on two-wheelers, bicycles, or foot',
          ],
          key_pollutant_driver:
            pm25 !== null
              ? `Fine particulate matter PM2.5 (${pmText})${wind !== null && wind < 8 ? ' trapped near ground level by calm wind and winter inversion' : ''}`
              : 'Urban vehicle exhaust, road dust, and seasonal stagnation',
          medical_disclaimer:
            'Informational guidance only, not a medical diagnosis. Please consult a qualified doctor for asthma, heart/lung conditions, or persistent symptoms.',
        },
        daily_routine: {
          morning: {
            period: 'morning',
            time_window: '06:00–10:30 AM',
            outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
            mask_guidance: isSevere
              ? 'Avoid non-essential outdoor activity; if commuting, wear a snug, well-sealed N95/FFP2 mask.'
              : 'Carry an N95/FFP2 mask near busy traffic corridors and intersections.',
            route_and_commute:
              profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk'
                ? 'Choose tree-lined residential side streets over arterial roads and avoid idling behind diesel buses.'
                : 'Keep windows rolled up and turn cabin AC to recirculate air rather than pulling in roadside exhaust.',
            tips: [
              {
                id: 'morning-shift-window',
                title: 'Shift morning errands & exercise to the cleaner afternoon window',
                action: `Early morning cold air traps smoke near the ground. Move walks, outdoor errands, or play to ${bestWindowText}, and do gentle indoor stretching instead.`,
                why_it_matters:
                  'Winter thermal inversions lock overnight traffic and heating emissions close to breathing height until midday sunlight disperses them.',
                estimated_impact:
                  'Estimate: shifting outdoor time out of morning inversion cuts peak outdoor PM2.5 inhaled by ~25–30%.',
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
                ? 'Sensitive groups should keep outdoor trips short and wear a well-fitted N95 mask even during the afternoon dip.'
                : 'Low-exertion errands are best scheduled here; wear N95 in dusty or high-traffic zones.',
            route_and_commute:
              'Complete essential outdoor errands and brief controlled ventilation during this lowest-PM2.5 window.',
            tips: [
              {
                id: 'afternoon-n95-mask',
                title: 'Upgrade from cloth/surgical masks to a sealed N95/FFP2',
                action:
                  'Press the nose bridge clip firmly and check for side gaps before stepping onto busy streets.',
                why_it_matters:
                  'Cloth and loose surgical masks let microscopic PM2.5 bypass around the edges and enter deep lung tissue.',
                estimated_impact:
                  'Estimate: a properly fitted N95 filters ~75% of real-world ambient PM2.5 during outdoor travel.',
                cost_level: 'under_500_inr',
                effort_level: 'low',
                impact_tier: 'high',
                impact_action_key: 'n95_mask',
              },
            ],
          },
          evening: {
            period: 'evening',
            time_window: '05:30–10:00 PM',
            outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
            mask_guidance:
              'Cooling air and rush-hour emissions cause PM2.5 to climb rapidly after sunset; wear N95 outdoors.',
            route_and_commute:
              'Avoid congested intersections after dusk; consolidate trips or switch to enclosed rail/metro where feasible.',
            tips: [
              {
                id: 'evening-seal-gaps',
                title: 'Close windows by dusk and seal door/window drafts',
                action:
                  'Shut windows before 5:30 PM and place a rolled damp towel or adhesive foam weatherstrip along door bottoms and leaky frames.',
                why_it_matters:
                  'Calm night air concentrates smog right outside walls and infiltrates through small perimeter gaps.',
                estimated_impact:
                  'Estimate: sealing perimeter gaps reduces indoor smog infiltration by ~20–25% overnight.',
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
            title: 'Wet-mop floors instead of dry sweeping or dusting',
            action:
              'Replace dry brooms and feather dusters with a damp microfiber mop and wet cloth wipe-downs.',
            why_it_matters:
              'Dry sweeping kicks settled heavy dust, soot, and allergens right back into the breathing zone.',
            estimated_impact:
              'Estimate: reduces indoor resuspended dust and coarse particulate spikes by ~15%.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'wet_mop',
          },
          {
            id: 'hack-cooking-exhaust',
            title: 'Run kitchen exhaust while cooking & eliminate indoor smoke',
            action:
              'Turn on the kitchen exhaust fan or chimney whenever frying or tempering spices, cover pans with lids, and skip incense sticks or mosquito coils.',
            why_it_matters:
              'Indoor cooking fumes and burning coils can push indoor PM2.5 above severe outdoor smog levels.',
            estimated_impact:
              'Estimate: cuts cooking-related indoor PM2.5 spikes by ~18% in enclosed kitchens.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'kitchen_exhaust',
          },
          {
            id: 'hack-purifier-or-crbox',
            title: profile.homeType.hasAirPurifier
              ? 'Optimize your existing HEPA purifier placement & pre-filter'
              : 'Build a low-cost DIY Corsi-Rosenthal box fan filter',
            action: profile.homeType.hasAirPurifier
              ? 'Place your purifier 30 cm away from walls in the main sleeping room, keep doors shut, and vacuum the washable pre-filter every 2 weeks.'
              : 'Tape a MERV-13 furnace filter (or DIY box frame) to a standard box fan to create a high-airflow clean-air zone in one bedroom.',
            why_it_matters:
              'Active mechanical filtration physically traps ultra-fine PM2.5 particles that ventilation alone cannot block during smog episodes.',
            estimated_impact:
              'Estimate: lowers closed-room PM2.5 by ~45–50% depending on room volume and air leakage.',
            cost_level: profile.homeType.hasAirPurifier ? 'free' : 'purifier_level',
            effort_level: 'medium',
            impact_tier: 'high',
            impact_action_key: 'corsi_rosenthal_or_purifier',
          },
          {
            id: 'hack-plants-caveat',
            title: 'Use indoor plants for comfort—not as a smog filter',
            action:
              'Keep low-maintenance plants like snake plant if you enjoy greenery, but avoid overwatering (which breeds mold spores) and rely on sealing/filtration for PM2.5.',
            why_it_matters:
              'Controlled chamber studies show potted plants remove negligible PM2.5 in real rooms compared with mechanical filters.',
            estimated_impact:
              'Estimate: near-0% direct PM2.5 reduction; prioritizes real filtration and source control instead.',
            cost_level: 'under_500_inr',
            effort_level: 'low',
            impact_tier: 'low',
            impact_action_key: 'general',
          },
        ],
        sustainable_alternatives: [
          {
            id: 'sustain-metro-carpool',
            title: 'Shift private vehicle trips to metro, bus, or carpool',
            action: `Swap your ${profile.commuteDistanceKm} km ${profile.commuteMode.replace('_', '-')} commute to metro/bus or a 3-person carpool at least 3 days this week.`,
            why_it_matters:
              'Tailpipe exhaust adds NO₂ and fine particulates right at street level where pedestrians and children breathe.',
            estimated_impact: `Estimate: switching a ${profile.commuteDistanceKm * 2} km daily round-trip from car to metro saves ~${Math.round(profile.commuteDistanceKm * 2 * 146)} g CO₂e/day.`,
            cost_level: 'free',
            effort_level: 'medium',
            impact_tier: 'high',
            impact_action_key: 'commute_shift_metro_bus',
          },
          {
            id: 'sustain-clean-fuel-no-burn',
            title: 'Keep cooking clean (LPG/induction) & prevent open waste burning',
            action:
              'Never burn dry leaves, trash, or wood outdoors; compost garden waste and use LPG, induction, or electric heating instead of solid fuel.',
            why_it_matters:
              'Open biomass and plastic burning releases concentrated toxic smoke that lingers all night under winter inversions.',
            estimated_impact:
              'Estimate: preventing a single household burn event avoids ~180 g CO₂e and ~4.5 g localized fine PM/day.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'stop_open_burning',
          },
        ],
        community_actions: [
          {
            id: 'comm-guard-heaters',
            title: 'Provide electric heaters for RWA security guards',
            action:
              'Ask your Resident Welfare Association (RWA) to replace overnight wood/trash bonfires at society gates with safe electric heaters and warm jackets.',
            why_it_matters:
              'Gate bonfires release dense smoke right next to ground-floor homes and guard cabins throughout winter nights.',
            estimated_impact:
              'Estimate: eliminates hyper-local nighttime smoke plumes across the residential block.',
            cost_level: 'under_500_inr',
            effort_level: 'medium',
            impact_tier: 'high',
            impact_action_key: 'stop_open_burning',
          },
          {
            id: 'comm-school-sweeping',
            title: 'Adopt damp sweeping & indoor school assemblies on high-AQI days',
            action:
              'Coordinate with neighborhood cleaners to dampen pathways before sweeping and encourage schools to move morning assemblies indoors above AQI 200.',
            why_it_matters:
              'Re-suspended road dust drives PM10 spikes, while active children inhale more air per kilogram of body weight.',
            estimated_impact:
              'Estimate: meaningfully cuts daytime dust plumes and children’s peak-hour exposure.',
            cost_level: 'free',
            effort_level: 'medium',
            impact_tier: 'medium',
            impact_action_key: 'wet_mop',
          },
        ],
      };

  return {
    today_snapshot: payload.today_snapshot,
    daily_routine: {
      morning: {
        ...payload.daily_routine.morning,
        tips: prioritizeTipsByEfficiency(payload.daily_routine.morning.tips),
      },
      afternoon: {
        ...payload.daily_routine.afternoon,
        tips: prioritizeTipsByEfficiency(payload.daily_routine.afternoon.tips),
      },
      evening: {
        ...payload.daily_routine.evening,
        tips: prioritizeTipsByEfficiency(payload.daily_routine.evening.tips),
      },
    },
    indoor_hacks: prioritizeTipsByEfficiency(payload.indoor_hacks),
    sustainable_alternatives: prioritizeTipsByEfficiency(payload.sustainable_alternatives),
    community_actions: prioritizeTipsByEfficiency(payload.community_actions),
    generatedAt: new Date().toISOString(),
    locale,
    source: 'fallback',
    model,
    notice,
  };
}

export function buildFallbackChatReply(
  message: string,
  airQuality: AirQualityData,
  profile: UserProfile,
  locale: Locale,
): { reply: string; disclaimer: string } {
  const aqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25;
  const bestWindow = airQuality.bestOutdoorWindow
    ? `${airQuality.bestOutdoorWindow.startHour}–${airQuality.bestOutdoorWindow.endHour}`
    : '1:00 PM–4:00 PM';
  const cat = getAqiCategory(aqi, pm25);

  const disclaimer =
    locale === 'hi'
      ? 'नोट: यह चिकित्सीय सलाह नहीं है। अस्थमा या सांस की परेशानी होने पर डॉक्टर से संपर्क करें।'
      : 'Note: Informational guidance only, not medical advice. Please consult a doctor for asthma or respiratory symptoms.';

  if (locale === 'hi') {
    const reply = [
      `${airQuality.location.name} में अभी ${airQuality.isLive ? 'लाइव' : 'अनुमानित'} US AQI ${aqi ?? 'N/A'} (${cat.label.hi}) और PM2.5 ${pm25 ?? 'N/A'} µg/m³ है।`,
      `आपके सवाल ("${message.slice(0, 80)}") के संदर्भ में:`,
      (aqi ?? 150) > 150
        ? `• बाहर खेलना या भारी व्यायाम टालें (विशेषकर बच्चों/अस्थमा के लिए)। यदि बाहर जाना ज़रूरी हो तो ${bestWindow} के बीच छोटा समय चुनें और N95/FFP2 मास्क पहनें।`
        : `• आप ${bestWindow} के बीच हल्की बाहरी गतिविधि रख सकते हैं, लेकिन भारी ट्रैफिक सड़कों से बचें।`,
      `• घर में गीले पोंछे, बंद खिड़की-दरारों की सीलिंग और खाना बनाते समय एग्जॉस्ट से इनडोर PM2.5 को कम रखें (अनुमानित 20–45% राहत)।`,
    ].join('\n');
    return { reply, disclaimer };
  }

  const reply = [
    `Based on ${airQuality.isLive ? 'live' : 'fallback'} readings for ${airQuality.location.name} (US AQI ${aqi ?? 'unavailable'}, ${cat.label.en}; PM2.5 ${pm25 ?? 'unavailable'} µg/m³):`,
    (aqi ?? 150) > 150
      ? `• Keep outdoor play or strenuous exertion indoors today—especially for ${profile.householdType.replace('_', ' ')} or anyone with ${profile.healthSensitivities.join(', ')}. If a brief outdoor trip is necessary, aim for ${bestWindow} with a well-fitted N95/FFP2 mask.`
      : `• Moderate caution applies: short outdoor activity is safest around ${bestWindow} away from busy traffic corridors.`,
    `• Indoors, keep windows closed after dusk, wet-mop instead of dry sweeping, and run kitchen exhaust while cooking (estimated ~20–45% indoor PM2.5 reduction depending on sealing and filtration).`,
  ].join('\n');

  return { reply, disclaimer };
}

