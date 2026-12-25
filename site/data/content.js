/**
 * ============================================================================
 *  SHRI CHITKALA VIMARSHAN PEETHAM (CVP) — SINGLE EDITABLE CONTENT FILE
 * ============================================================================
 *  Edit text, contact info, events, blogs, gallery photos, and PDF/audio links
 *  here anytime without touching HTML or CSS.
 *
 *  Tip: For daily/weekly Blogs & Gallery updates WITHOUT editing this file,
 *  simply add rows in your Google Sheet tabs:
 *    - _BlogPosts   (Published = Yes)
 *    - _GalleryPhotos (Visible = Yes)
 *  The website automatically pulls live Sheet posts first and uses the items
 *  below as instant starter/fallback content.
 */

window.CVP_SITE_CONTENT = {
  // Live Google Apps Script Web App URL (powers announcements, Sankalpa, campaigns, blogs & gallery)
  apiUrl: 'https://script.google.com/macros/s/AKfycbynJ4Hh-LmncudL379Dftkhg1zYJIdWhw0yMFWc86Ga7f-0LxoZqYFmZD06wzvR9uwO/exec',

  // Live Upasana Counter URL (hosted same-origin under /app/index.html, embedded on counter.html)
  counterUrl: './app/index.html',

  // Official Peetham branding assets (local fast PNGs built from the official crest)
  bannerUrl: 'https://raw.githubusercontent.com/nileshsabnis11/CVP/refs/heads/main/chrome_OdpDuheTfr.png',
  faviconUrl: './assets/images/brand/logo-mark.png',
  logoFullUrl: './assets/images/brand/logo-full-transparent.png',
  logoLightUrl: './assets/images/brand/logo-emblem-light.png',

  brand: {
    invocation: '॥ श्री मात्रे नमः ॥',
    nameMr: 'श्री चित्कला विमर्शन पीठम्',
    nameEn: 'Shri Chitkala Vimarshan Peetham',
    cityMr: 'वाशीम',
    cityEn: 'Washim',
    addressMr: 'श्री राजलक्ष्मी एंटरप्रायझेस, श्री चित्कला विमर्शन पीठम्, वाशीम – पिनकोड : ४४४५०५',
    addressEn: 'Shri Rajlaxmi Enterprises, Shri Chitkala Vimarshan Peetham, Washim – Pincode: 444505',
    taglineMr: 'श्री विद्या उपासना, साधना आणि सेवा परंपरा',
    taglineEn: 'Shri Vidya Upasana, Sadhana & Seva Tradition'
  },

  // Edit your real phone, WhatsApp, email, visiting hours, and Google Map link below
  contact: {
    phone: '+91 97664 13525',
    whatsappNumber: '910000000000',
    parayanWhatsappGroupUrl: '', // Paste your WhatsApp Group invite link here (shown after Parayan registration)
    email: 'info@example.org',
    hoursMr: 'सकाळी ६:०० ते ९:०० · संध्याकाळी ६:०० ते ८:३० (दररोज)',
    hoursEn: '6:00 AM – 9:00 AM · 6:00 PM – 8:30 PM (Daily)',
    mapUrl: 'https://maps.google.com/?q=Lakhala,+Washim,+Maharashtra+444505'
  },

  // Daily rotating devotional quotes (changes automatically each day on homepage)
  dailyQuotes: [
    { mr: '॥ श्री मात्रे नमः ॥ नियमित उपासना हेच शांत व स्थिर जीवनाचे मूलमंत्र आहे.', en: '॥ Shri Matre Namah ॥ Consistent daily devotion is the foundation of a calm life.' },
    { mr: 'श्रद्धा, सातत्य आणि शांत मन — या तीन गोष्टी उपासनेला पूर्णत्व देतात.', en: 'Faith, consistency, and a calm mind bring daily sadhana to fulfillment.' },
    { mr: 'ज्या घरात नामस्मरण आणि स्तोत्रपठण नित्य होते, तेथे सकारात्मक ऊर्जा सदैव नांदते.', en: 'Where chanting and stotra recitation dwell daily, positive grace flows continuously.' },
    { mr: 'गुरुकृपेने केलेली प्रत्येक साधना अंतर्मनात प्रकाश आणि आत्मविश्वास जागवते.', en: 'Every practice guided by Guru grace awakens inner clarity and quiet strength.' },
    { mr: 'संकल्प जेव्हा सामूहिक होतो, तेव्हा त्याचे पुण्य व सकारात्मक ऊर्जा अनेकपटींनी वाढते.', en: 'When a sacred Sankalpa is shared together, its harmony multiplies manifold.' },
    { mr: 'काळ कितीही धावपळीचा असो, दिवसातील काही मिनिटे देवीस्मरणासाठी राखीव ठेवा.', en: 'No matter how busy the day, reserve a few quiet minutes for sacred remembrance.' },
    { mr: 'नम्रता, सेवा आणि भक्ती — हीच श्री विद्या साधनेची तीन दिव्य पुष्पे आहेत.', en: 'Humility, seva, and devotion are the three sacred flowers of Shri Vidya sadhana.' }
  ],

  social: {
    facebook: 'https://www.facebook.com/Shricvp',
    facebookAlbums: 'https://www.facebook.com/Shricvp/photos_albums',
    messenger: 'https://www.facebook.com/messages/t/Shricvp/',
    instagram: 'https://www.instagram.com/chitkalavimarshan'
  },

  // Editable About page content (replace placeholders with your exact Peetham history & lineage)
  about: {
    introMr: 'श्री चित्कला विमर्शन पीठम्, वाशीम हे श्री ललिता त्रिपुरसुंदरी व श्री विद्या उपासनेसाठी समर्पित आध्यात्मिक केंद्र आहे. दैनंदिन पारायण, महामंत्र नामस्मरण आणि सामूहिक संकल्प साधनेच्या माध्यमातून साधकांना एकत्र जोडणे हा पीठाचा मुख्य हेतू आहे.',
    introEn: 'Shri Chitkala Vimarshan Peetham, Washim is a spiritual center dedicated to Shri Lalita Tripurasundari and Shri Vidya Upasana. Our mission is to unite seekers through daily Parayan, Mahamantra chanting, and collective Sankalpa practice.',
    pillars: [
      {
        titleMr: 'नित्य उपासना',
        titleEn: 'Daily Upasana',
        descMr: 'श्री ललिता सहस्त्रनाम, श्री दुर्गा सप्तश्लोकी स्तोत्र आणि महामंत्र नामस्मरणाची नियमित साधना.',
        descEn: 'Regular recitation of Shri Lalita Sahasranama, Shri Durga Saptashloki Stotra, and Mahamantra chanting.'
      },
      {
        titleMr: 'सामूहिक संकल्प',
        titleEn: 'Collective Sankalpa',
        descMr: 'सर्व साधकांच्या सहभागाने विश्वशांती व लोककल्याणासाठी सामूहिक पारायण संकल्प.',
        descEn: 'Collective Parayan vows undertaken by all devotees for harmony, grace, and community well-being.'
      },
      {
        titleMr: 'संस्कार व सेवा',
        titleEn: 'Values & Seva',
        descMr: 'उत्सव, सत्संग, मार्गदर्शन आणि आध्यात्मिक लेखांद्वारे साधकांचा निरंतर संवाद.',
        descEn: 'Festivals, satsang, guidance, and daily/weekly articles fostering continuous spiritual connection.'
      }
    ],
    lineageNoteMr: 'येथे गुरु परंपरा, स्थापनेचा इतिहास आणि विश्वस्त मंडळाची माहिती तुम्ही `site/data/content.js` मधून सहज अद्ययावत करू शकता.',
    lineageNoteEn: 'You can update the Guru parampara, Peetham history, and trust details anytime inside `site/data/content.js`.'
  },

  // Editable Upasana guide cards
  upasanaPractices: [
    {
      titleMr: 'श्री ललिता सहस्त्रनाम स्तोत्र',
      titleEn: 'Shri Lalita Sahasranama Stotra',
      descMr: 'आदि पराशक्ती श्री ललितांबिका देवीच्या एक हजार दिव्य नामांचे पारायण. साधक आपली दैनंदिन संख्या उपासना पोर्टलवर नोंदवू शकतात.',
      descEn: 'Recitation of the thousand sacred names of Shri Lalitambika Devi. Seekers can log their daily count in the Upasana Counter.',
      image: './assets/images/lalitambika-hero.jpg'
    },
    {
      titleMr: 'श्री दुर्गा सप्तश्लोकी स्तोत्र',
      titleEn: 'Shri Durga Saptashloki Stotra',
      descMr: 'सप्तशतीचे सार सामावलेल्या सात दिव्य श्लोकांचे नित्य पठण. सकाळी किंवा संध्याकाळी श्रद्धेने पारायण करावे.',
      descEn: 'The essence of Durga Saptashati in seven sacred verses—ideal for calm, focused daily recitation.',
      image: './assets/images/temple-altar.jpg'
    },
    {
      titleMr: 'महामंत्र नामस्मरण',
      titleEn: 'Mahamantra Chanting',
      descMr: 'दररोजच्या उपासनेचा अविभाज्य भाग म्हणून महामंत्र नामस्मरण करून त्याची होय/नाही अशी नोंद ठेवावी.',
      descEn: 'An essential pillar of daily sadhana—record your daily Mahamantra chanting completion cleanly.',
      image: './assets/images/sri-yantra.jpg'
    }
  ],

  // Editable Events & Festivals (add/remove objects freely)
  events: [
    {
      date: '2026-12-25',
      titleMr: 'मार्गशीर्ष विशेष सामूहिक पारायण',
      titleEn: 'Margashirsha Special Collective Parayan',
      locationMr: 'श्री चित्कला विमर्शन पीठम्, वाशीम',
      locationEn: 'Shri Chitkala Vimarshan Peetham, Washim',
      descMr: 'सामूहिक श्री ललिता सहस्त्रनाम पारायण, कुंकुमार्चन आणि आरती. सर्व साधकांनी वेळेवर उपस्थित राहावे.',
      descEn: 'Collective Shri Lalita Sahasranama recitation, Kumkumarchana, and Aarti. All devotees are warmly invited.',
      url: './counter.html'
    },
    {
      date: '2027-01-14',
      titleMr: 'मकर संक्रांत उपासना संकल्प आरंभ',
      titleEn: 'Makar Sankranti Upasana Sankalpa Launch',
      locationMr: 'पीठम् व ऑनलाइन सहभाग',
      locationEn: 'At Peetham & Online Participation',
      descMr: 'नवीन वर्षासाठी विशेष सामूहिक उपासना संकल्पाचा शुभारंभ व मार्गदर्शन सत्र.',
      descEn: 'Launch of the new seasonal collective Sankalpa and guidance session for participating families.',
      url: './upasana.html'
    }
  ],

  // Editable Guru Parampara page (replace placeholders with your exact lineage details & photos)
  guruParampara: {
    introMr: 'श्री विद्या उपासना परंपरेत गुरुकृपेचे अनन्यसाधारण महत्त्व आहे. गुरुंपासून प्राप्त झालेल्या मंत्र, ज्ञान आणि संस्कारांनीच साधकाचा आध्यात्मिक प्रवास प्रकाशमान होतो.',
    introEn: 'In the Shri Vidya tradition, the grace of the Guru is the foundation of all sadhana. Update your Peetham\'s sacred lineage names, periods, descriptions, and photos anytime inside `site/data/content.js`.',
    lineage: [
      {
        order: '1',
        nameMr: 'आदि गुरु (येथे नाव जोडा)',
        nameEn: 'Adi Guru (Add Name)',
        periodMr: 'परंपरा / काळ (ऐच्छिक)',
        periodEn: 'Lineage / Period (Optional)',
        descMr: 'गुरुजींचे कार्य, साधना व पीठातील योगदान येथे संक्षिप्तपणे लिहा.',
        descEn: 'Add a brief introduction about the Guru\'s teachings, sadhana, and blessings.',
        image: './assets/images/sri-yantra.jpg'
      },
      {
        order: '2',
        nameMr: 'परम गुरु (येथे नाव जोडा)',
        nameEn: 'Parama Guru (Add Name)',
        periodMr: 'परंपरा / काळ (ऐच्छिक)',
        periodEn: 'Lineage / Period (Optional)',
        descMr: 'गुरु परंपरेतील मार्गदर्शन व विशेष उपदेश येथे नमूद करता येतील.',
        descEn: 'Share the guiding principles, lineage milestones, and spiritual message here.',
        image: './assets/images/temple-altar.jpg'
      },
      {
        order: '3',
        nameMr: 'श्री गुरु (येथे नाव जोडा)',
        nameEn: 'Shri Guru (Add Name)',
        periodMr: 'सद्य गुरु / मार्गदर्शक',
        periodEn: 'Guiding Guru',
        descMr: 'श्री चित्कला विमर्शन पीठामधील नित्य उपासना व सामूहिक संकल्पाचे प्रेरणास्थान.',
        descEn: 'The guiding light behind daily upasana, collective Sankalpa, and seva at the Peetham.',
        image: './assets/images/lalitambika-hero.jpg'
      }
    ]
  },

  // Editable Resources (add a `pdf` link for view-only embedded reading, or `url` for regular page links)
  // Tip: For Google Drive PDFs/audio, paste the normal share link AND disable Download/Print in Drive sharing settings.
  // Leave `audio: ''` blank if no audio clip exists for a stotra (the audio player stays hidden automatically).
  resources: [
    {
      category: 'Stotra PDF',
      titleMr: 'श्री ललिता सहस्त्रनाम स्तोत्र',
      titleEn: 'Shri Lalita Sahasranama Stotra',
      descMr: '',
      descEn: '',
      pdf: 'https://drive.google.com/file/d/1VFxVvCPxgOV2bnelb65sQgpeuqEjEIVB/view?usp=sharing',
      audio: ''
    },
    {
      category: 'Stotra PDF',
      titleMr: 'श्री दुर्गा सप्तश्लोकी स्तोत्र',
      titleEn: 'Shri Durga Saptashloki Stotra',
      descMr: '',
      descEn: '',
      pdf: 'https://drive.google.com/file/d/1MSkre6jFmsfbUxeU_WKys-ioRsmGJWIP/view?usp=sharing',
      audio: ''
    },
    {
      category: 'Mahamantra PDF',
      titleMr: 'महामंत्र नामस्मरण',
      titleEn: 'Mahamantra',
      descMr: '',
      descEn: '',
      pdf: 'https://drive.google.com/file/d/1EhJd-u6ni6wo_BFbefS9OG9vlD0Z5cIT/view?usp=sharing',
      audio: 'https://drive.google.com/file/d/1PGl-G7dfxfH2lvILHgfbxFbmJ_tinRX7/view?usp=sharing'
    }
  ],

  // Starter Blog Posts (automatically combined with live rows from Google Sheet tab `_BlogPosts`)
  blogs: [
    {
      id: 'starter-1',
      date: '2026-12-19',
      category: 'Upasana',
      titleMr: 'दैनंदिन उपासनेतील सातत्याचे महत्त्व',
      titleEn: 'The Power of Consistency in Daily Upasana',
      image: './assets/images/temple-altar.jpg',
      bodyMr: 'आध्यात्मिक प्रगतीसाठी संख्येपेक्षा नियमितता अधिक महत्त्वाची आहे. दररोज श्रद्धेने केलेले एक श्री ललिता सहस्त्रनाम पारायण किंवा काही मिनिटांचे महामंत्र नामस्मरण मनाला अखंड शांती आणि स्थिरता देते.\n\nपीठामधील सर्व साधकांनी दररोज एक ठराविक वेळ निवडून उपासना करावी आणि आपल्या प्रगतीची नोंद न विसरता ठेवावी.',
      bodyEn: 'In spiritual practice, consistency matters far more than sheer volume. A single recitation of Shri Lalita Sahasranama or a few quiet minutes of Mahamantra chanting performed daily with devotion brings lasting steadiness and peace.\n\nWe encourage every seeker at the Peetham to fix a quiet daily time for sadhana and keep recording their daily practice regularly.'
    },
    {
      id: 'starter-2',
      date: '2026-12-15',
      category: 'Philosophy',
      titleMr: 'श्री विद्या उपासना आणि अंतर्मनाची जागृती',
      titleEn: 'Shri Vidya Upasana and Inner Awakening',
      image: './assets/images/sri-yantra.jpg',
      bodyMr: 'श्री चक्र हे केवळ भौमितिक चिन्ह नाही, तर ब्रह्मांडीय शक्ती आणि अंतर्मन यांच्यातील संवादाचे प्रतीकात्मक रूप आहे. भक्ती, ज्ञान आणि शिस्त यांचा समन्वय साधल्यास दैनंदिन जीवनात सकारात्मक बदल घडून येतात.\n\nलवकरच या विभागातून साप्ताहिक चिंतन आणि गुरु-मार्गदर्शन प्रसिद्ध केले जाईल.',
      bodyEn: 'The Sri Yantra is not merely a geometric diagram—it represents the harmony between cosmic energy and inner awareness. When devotion, clarity, and discipline come together, everyday life gradually becomes calmer and more purposeful.\n\nWeekly reflections and guidance articles will be published here regularly.'
    },
    {
      id: 'starter-3',
      date: '2026-12-10',
      category: 'Announcement',
      titleMr: 'ऑनलाइन उपासना नोंद पोर्टलची नवी सुरुवात',
      titleEn: 'Introducing the Enhanced Online Upasana Portal',
      image: './assets/images/lalitambika-hero.jpg',
      bodyMr: 'सर्व साधकांच्या सोयीसाठी दैनंदिन पारायण नोंद पोर्टल आता मराठी व इंग्रजी दोन्ही भाषांत उपलब्ध आहे. मोबाईलवरून केवळ काही सेकंदात कुटुंबातील सर्वांची नोंद एकत्र करता येते.\n\nअधिक माहितीसाठी मुख्य मेनूमधील "उपासना नोंद" या विभागात भेट द्या.',
      bodyEn: 'For the convenience of all devotees, our daily Parayan Counter is now available in both Marathi and English. Families can log entries for all members together in just seconds from any phone.\n\nVisit "Upasana Counter" in the navigation menu to get started.'
    }
  ],

  // Starter Gallery Photos (automatically combined with live rows from Google Sheet tab `_GalleryPhotos`)
  gallery: [
    {
      id: 'gal-1',
      date: '2026-12-19',
      category: 'Darshan',
      captionMr: 'श्री ललितांबिका देवी (मूळ भक्तिपूर्ण कलाकृती)',
      captionEn: 'Shri Lalitambika Devi (Original Devotional Artwork)',
      image: './assets/images/lalitambika-hero.jpg'
    },
    {
      id: 'gal-2',
      date: '2026-12-15',
      category: 'Sacred Art',
      captionMr: 'श्री यंत्र — पवित्र भौमितिक प्रतीक',
      captionEn: 'Sri Yantra — Sacred Geometric Motif',
      image: './assets/images/sri-yantra.jpg'
    },
    {
      id: 'gal-3',
      date: '2026-12-10',
      category: 'Utsav',
      captionMr: 'समई, स्तोत्र ग्रंथ आणि पूजन साहित्य',
      captionEn: 'Brass Samai Lamp, Stotra Grantha & Puja Altar',
      image: './assets/images/temple-altar.jpg'
    }
  ]
};
