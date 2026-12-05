import { ChecklistItemDef, ProjectType } from './types.js';

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: 'Website / Landing Page',
  ecommerce: 'E-Commerce / Storefront',
  app: 'Web / Mobile App',
  logo: 'Logo & Brand Identity',
  video: 'Video Edit / Motion Reel',
  custom: 'Custom Digital Project',
};

const SHARED_DEADLINE: ChecklistItemDef = {
  key: 'deadline',
  label: 'Hard Launch / Delivery Date',
  category: 'Timeline',
  priority: 'critical',
  patterns: [
    /\b(jan|feb|mar|apr|may|jun|june|jul|july|aug|sep|oct|nov|dec)\s*\d{1,2}\b/i,
    /\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b/,
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|somwar|mangalwar|shukrawar)\b/i,
    /\b(next month|next week|this week|kal tak|agale mahine|agle hafte|mahine ke end)\b/i,
    /(अगले महीने|कल तक|इस हफ्ते|सोमवार|शुक्रवार|तारीख)/,
  ],
  questions: {
    en: 'What exact calendar date do you need this live?',
    hi: 'कृपया बताएं कि आपको यह किस exact तारीख तक लाइव चाहिए?',
    hinglish: 'Exact calendar date kya lock karein launch ke liye?',
  },
};

const SHARED_BUDGET: ChecklistItemDef = {
  key: 'budget',
  label: 'Approved Budget & Payment Split',
  category: 'Commercials',
  priority: 'critical',
  patterns: [
    /(₹|rs\.?|inr|\$|usd)\s*\d[\d,]*/i,
    /\b\d+\s*(k|hazaar|hazar|lakh|lakhs)\b/i,
    /\bbudget\b/i,
    /(बजट|हज़ार|लाख|रुपये)/,
  ],
  questions: {
    en: 'What budget range is approved, and does 50% upfront / 50% on delivery work?',
    hi: 'आपका स्वीकृत बजट कितना है और क्या 50% एडवांस / 50% डिलीवरी पर ठीक रहेगा?',
    hinglish: 'Budget range kya lock hai, aur 50% upfront / 50% delivery split chalega?',
  },
};

const SHARED_REVISIONS: ChecklistItemDef = {
  key: 'revisions',
  label: 'Revision Cap & Sign-off Rule',
  category: 'Governance',
  priority: 'important',
  patterns: [
    /\b\d+\s*(revisions?|rounds?|changes?)\b/i,
    /\b(unlimited revisions?|sign[- ]?off|approval)\b/i,
    /(रिवीजन|बदलाव)/,
  ],
  questions: {
    en: 'Can we lock 2 structured revision rounds before v1 freeze?',
    hi: 'क्या हम v1 फ्रीज़ से पहले 2 रिवीजन राउंड तय कर सकते हैं?',
    hinglish: 'Kya v1 freeze se pehle 2 revision rounds lock kar dein?',
  },
};

const SHARED_ASSETS: ChecklistItemDef = {
  key: 'assets',
  label: 'Copy, Media & Brand Assets Owner',
  category: 'Content',
  priority: 'important',
  patterns: [
    /\b(photos?|images?|copy|content|text|logo|notion|drive|figma|footage|clips?|assets?)\b/i,
    /(फोटो|लोगो|कंटेंट|वीडियो क्लिप|टेक्स्ट)/,
  ],
  questions: {
    en: 'Who is supplying final text copy, photos, and logo files — and by when?',
    hi: 'फाइनल टेक्स्ट, फोटो और लोगो फाइलें कौन देगा और कब तक?',
    hinglish: 'Final photos, copy aur logo files kaun bhejega aur kis din tak?',
  },
};

export const CHECKLISTS: Record<ProjectType, ChecklistItemDef[]> = {
  ecommerce: [
    {
      key: 'pages_scope',
      label: 'Storefront Pages & Sitemap',
      category: 'Scope',
      priority: 'critical',
      patterns: [
        /\b\d+\s*pages?\b/i,
        /\b(home|shop|catalog|cart|checkout|about|contact|product)\b/i,
        /(होम|शॉप|पेज|कैटलॉग)/,
      ],
      questions: {
        en: 'Which exact pages are in v1 (e.g. Home, Shop, Product Detail, Contact)?',
        hi: 'v1 में कौन-कौन से पेज होंगे (जैसे Home, Shop, Product, Contact)?',
        hinglish: 'v1 mein exact kaunse pages honge (jaise Home, Shop, About, Contact)?',
      },
    },
    {
      key: 'checkout_flow',
      label: 'Order & Payment Flow (WhatsApp vs Gateway)',
      category: 'Features',
      priority: 'critical',
      patterns: [
        /\b(whatsapp|upi|razorpay|stripe|cod|checkout|order button|payment)\b/i,
        /(व्हाट्सएप|पेमेंट|ऑर्डर|यूपीआई)/,
      ],
      questions: {
        en: 'Do customers order via WhatsApp message or online UPI/card checkout?',
        hi: 'कस्टमर WhatsApp से ऑर्डर करेंगे या ऑनलाइन UPI/कार्ड पेमेंट होगा?',
        hinglish: 'Shop pe sirf WhatsApp order button chahiye ya Razorpay/UPI checkout bhi?',
      },
    },
    {
      key: 'sku_count',
      label: 'Initial Product / SKU Count',
      category: 'Content',
      priority: 'important',
      patterns: [/\b\d+\s*(products?|items?|skus?|kurtis?|sarees?|shirts?)\b/i, /(प्रोडक्ट|आइटम)/],
      questions: {
        en: 'How many products/SKUs are launching in v1?',
        hi: 'लॉन्च में कितने प्रोडक्ट्स (SKUs) लिस्ट करने हैं?',
        hinglish: 'Launch mein kitne products/SKUs upload karne hain?',
      },
    },
    SHARED_DEADLINE,
    SHARED_BUDGET,
    SHARED_ASSETS,
    SHARED_REVISIONS,
    {
      key: 'domain_hosting',
      label: 'Domain & Hosting Access',
      category: 'Infra',
      priority: 'nice',
      patterns: [/\b(domain|hosting|godaddy|shopify|vercel|netlify)\b/i, /(डोमेन|होस्टिंग)/],
      questions: {
        en: 'Do you already own the domain name and hosting, or should we set them up?',
        hi: 'क्या आपके पास डोमेन और होस्टिंग पहले से है?',
        hinglish: 'Domain aur hosting already liya hua hai ya hum setup karein?',
      },
    },
  ],

  website: [
    {
      key: 'pages_scope',
      label: 'Page List & Sections',
      category: 'Scope',
      priority: 'critical',
      patterns: [
        /\b\d+\s*pages?\b/i,
        /\b(home|hero|pricing|about|contact|faq|waitlist|landing|menu|services)\b/i,
        /(पेज|होम|मेनू|सर्विस)/,
      ],
      questions: {
        en: 'Which exact pages or landing sections do we need in v1?',
        hi: 'v1 में कौन-कौन से पेज या सेक्शन बनाने हैं?',
        hinglish: 'v1 mein exact kaunse pages ya sections chahiye?',
      },
    },
    {
      key: 'conversion_cta',
      label: 'Primary Visitor Action (CTA)',
      category: 'Features',
      priority: 'critical',
      patterns: [
        /\b(form|waitlist|book|booking|whatsapp|call|lead|contact|signup|demo)\b/i,
        /(फॉर्म|बुकिंग|कॉल|व्हाट्सएप)/,
      ],
      questions: {
        en: 'What is the #1 action a visitor should take — book a call, submit a form, or WhatsApp?',
        hi: 'विज़िटर को साइट पर मुख्य रूप से क्या करना चाहिए — फॉर्म भरना, कॉल या बुकिंग?',
        hinglish: 'Visitor ko main action kya lena hai — form bharna, booking ya WhatsApp?',
      },
    },
    SHARED_DEADLINE,
    SHARED_BUDGET,
    SHARED_ASSETS,
    SHARED_REVISIONS,
    {
      key: 'domain_hosting',
      label: 'Domain, Hosting & Analytics',
      category: 'Infra',
      priority: 'nice',
      patterns: [/\b(domain|hosting|analytics|seo)\b/i, /(डोमेन|होस्टिंग)/],
      questions: {
        en: 'Do you already have a domain and hosting account ready?',
        hi: 'क्या आपके पास डोमेन और होस्टिंग तैयार है?',
        hinglish: 'Domain aur hosting ready hai kya?',
      },
    },
  ],

  app: [
    {
      key: 'platforms',
      label: 'Target Platforms (Web / iOS / Android)',
      category: 'Scope',
      priority: 'critical',
      patterns: [/\b(ios|android|web|mobile|pwa|react native|flutter)\b/i, /(एंड्रॉयड|आईओएस|वेब|मोबाइल)/],
      questions: {
        en: 'Which platforms are required for v1: Web app, Android, iOS, or all?',
        hi: 'v1 के लिए कौन से प्लेटफॉर्म चाहिए: Web, Android, या iOS?',
        hinglish: 'v1 mein kaunsa platform chahiye: Web, Android, ya iOS?',
      },
    },
    {
      key: 'core_flows',
      label: 'Core User Roles & Screens',
      category: 'Features',
      priority: 'critical',
      patterns: [
        /\b(login|auth|admin|dashboard|booking|chat|profile|feed|map|tracking)\b/i,
        /(लॉगिन|एडमिन|डैशबोर्ड|बुकिंग)/,
      ],
      questions: {
        en: 'List the 3 core user flows and whether an admin panel is needed in v1.',
        hi: 'मुख्य 3 यूज़र फ्लो बताएं और क्या v1 में एडमिन पैनल भी चाहिए?',
        hinglish: 'Top 3 user flows kya hain aur kya admin panel v1 mein chahiye?',
      },
    },
    SHARED_DEADLINE,
    SHARED_BUDGET,
    SHARED_ASSETS,
    SHARED_REVISIONS,
  ],

  logo: [
    {
      key: 'brand_vibe',
      label: 'Brand Name, Industry & 3 References',
      category: 'Direction',
      priority: 'critical',
      patterns: [/\b(brand|company|name|reference|minimal|wordmark|icon|monogram)\b/i, /(ब्रांड|नाम|रेफरेंस)/],
      questions: {
        en: 'What is the exact brand name/tagline, and share 2–3 logos you admire.',
        hi: 'ब्रांड का पूरा नाम/टैगलाइन क्या है, और 2–3 रेफरेंस लोगो भेजें।',
        hinglish: 'Exact brand name aur tagline kya hai, aur 2-3 pasand ke logos bhejo?',
      },
    },
    {
      key: 'deliverables',
      label: 'Export Formats & Usage (Print / Social / Packaging)',
      category: 'Scope',
      priority: 'important',
      patterns: [/\b(svg|png|vector|pdf|packaging|print|social|card|palette)\b/i, /(प्रिंट|पैकेजिंग|वेक्टर)/],
      questions: {
        en: 'Where will the logo live (website, packaging, signage) and do you need vector SVG/AI files?',
        hi: 'लोगो कहाँ इस्तेमाल होगा (वेबसाइट, पैकेजिंग, प्रिंट) और क्या वेक्टर फाइलें चाहिए?',
        hinglish: 'Logo kahan use hoga (site, packaging, print) aur vector SVG/AI files chahiye?',
      },
    },
    SHARED_DEADLINE,
    SHARED_BUDGET,
    SHARED_REVISIONS,
  ],

  video: [
    {
      key: 'duration_format',
      label: 'Runtime & Aspect Ratio (9:16 Reel vs 16:9)',
      category: 'Scope',
      priority: 'critical',
      patterns: [/\b(\d+\s*(sec|min|minute)|reel|shorts|youtube|9:16|16:9|vertical)\b/i, /(रील|शॉर्ट्स|मिनट|सेकंड)/],
      questions: {
        en: 'What is the target runtime and format (9:16 Reels/Shorts or 16:9 YouTube)?',
        hi: 'वीडियो की लंबाई और फॉर्मेट (9:16 रील या 16:9 यूट्यूब) क्या रहेगा?',
        hinglish: 'Video kitne second/minute ka hoga aur format (9:16 Reel ya 16:9)?',
      },
    },
    SHARED_ASSETS,
    SHARED_DEADLINE,
    SHARED_BUDGET,
    SHARED_REVISIONS,
  ],

  custom: [
    {
      key: 'pages_scope',
      label: 'Core Deliverables & Scope',
      category: 'Scope',
      priority: 'critical',
      patterns: [/\b(deliverable|feature|page|screen|module|scope)\b/i, /(पेज|फीचर|मॉड्यूल)/],
      questions: {
        en: 'What are the exact deliverables included in v1?',
        hi: 'v1 में कौन-कौन से मुख्य डिलीवरेबल्स शामिल हैं?',
        hinglish: 'v1 mein exact kya-kya deliverables chahiye?',
      },
    },
    SHARED_DEADLINE,
    SHARED_BUDGET,
    SHARED_ASSETS,
    SHARED_REVISIONS,
  ],
};
