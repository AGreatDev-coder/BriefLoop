export const CHAPTERS = [
  { id: 'cover', num: '00', label: 'Cover' },
  { id: 'problem', num: '01', label: 'The Message' },
  { id: 'engine', num: '02', label: 'Brief Engine' },
  { id: 'chat', num: '03', label: 'Two-Way Chat' },
  { id: 'proof', num: '04', label: 'Daily Proof' },
  { id: 'progress', num: '05', label: 'Progress & Scope' },
  { id: 'flow', num: '06', label: '10-Step Flow' },
  { id: 'audience', num: '07', label: 'Who & Team' },
];

export const VAGUE_NOTES = [
  {
    id: 'note-1',
    sender: 'WhatsApp · 11:42 PM',
    message: '"Bhai website chahiye, modern look, next month tak ready kar dena."',
    gaps: ['No page list', 'No content owner', '"Modern" undefined', 'No exact date'],
    cost: '3 rounds of unpaid rework',
    tilt: '-2.5deg',
  },
  {
    id: 'note-2',
    sender: 'Email · Re: App',
    message: '"Need a simple booking app like UrbanCompany, budget tight hai, ASAP."',
    gaps: ['Payments missing', 'Admin panel unpriced', 'No platform (iOS/Web)', '"ASAP" = friction'],
    cost: 'Scope doubled mid-sprint',
    tilt: '2deg',
  },
  {
    id: 'note-3',
    sender: 'Voice note transcript',
    message: '"Bas 4-5 pages aur thoda animation, logo baad mein bhejunga."',
    gaps: ['Blocked on brand assets', 'Revision cap missing', 'No definition of done'],
    cost: 'Final invoice held 45 days',
    tilt: '-1.2deg',
  },
];

export const DEFAULT_HINGLISH_PROMPT =
  'Bhai ek website chahiye mere clothing store ke liye, modern look aur simple navigation ho. 4 pages honge (Home, Shop, About, Contact) aur WhatsApp order button chahiye. Next month tak live karni hai, photos main Friday tak bhej dunga. Budget around 25k hai, ASAP start karte hain.';

export const PRESET_PROMPTS = [
  {
    label: 'Clothing Store (Hinglish)',
    text: DEFAULT_HINGLISH_PROMPT,
  },
  {
    label: 'SaaS Landing Page',
    text: 'We need a clean landing page for our B2B analytics tool before our product hunt launch on May 18. Need hero, pricing, and waitlist form. Copy is ready in Notion. Make it look sleek and fast.',
  },
  {
    label: 'Cafe Menu + Orders',
    text: 'Bro cafe ke liye ek site bana do, menu dikhe aur table book ho jaye. Simple rakhna, Instagram feed bhi laga dena. Budget baad mein discuss karenge, jaldi chahiye.',
  },
];

/**
 * Deterministic brief extraction engine (zero API needed).
 * Reads pasted English / Hindi / Hinglish text, detects project type,
 * highlights red-flag vague words, compares against a fixed checklist,
 * and outputs Confirmed (with verbatim quote), Assumed, and Missing items.
 */
export function runDeterministicExtraction(rawText) {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  // 1. Detect project type
  let projectType = 'Custom Web Project';
  if (/clothing|store|shop|ecommerce|order|cart|product/.test(lower)) {
    projectType = 'E-Commerce / Storefront';
  } else if (/cafe|restaurant|menu|table|book/.test(lower)) {
    projectType = 'Hospitality / Booking Site';
  } else if (/saas|analytics|waitlist|pricing|b2b|product hunt/.test(lower)) {
    projectType = 'SaaS Marketing Site';
  }

  // 2. Detect red-flag words
  const redFlagDict = [
    { word: 'modern', reason: 'Subjective aesthetic — needs 2-3 reference URLs.' },
    { word: 'simple', reason: 'Hides unstated expectations around flows & states.' },
    { word: 'asap', reason: 'Creates deadline ambiguity without a calendar date.' },
    { word: 'jaldi', reason: 'Urgency without a hard launch date causes crunch.' },
    { word: 'sleek', reason: 'Needs concrete visual direction before design starts.' },
    { word: 'baad mein', reason: 'Deferred scope/budget often triggers payment disputes.' },
    { word: 'around', reason: 'Soft budget range — lock fixed milestone pricing.' },
  ];

  const redFlags = redFlagDict.filter((rf) => lower.includes(rf.word));

  // Helper to extract verbatim snippet around a regex match
  const findQuote = (regex) => {
    const match = text.match(regex);
    if (!match) return null;
    const idx = match.index || 0;
    const start = Math.max(0, text.lastIndexOf('.', idx) + 1);
    const nextPeriod = text.indexOf('.', idx + match[0].length);
    const end = nextPeriod === -1 ? text.length : nextPeriod + 1;
    return text.slice(start, end).trim();
  };

  const confirmed = [];
  const assumed = [];
  const missing = [];

  // Checklist evaluation
  // 1. Pages / Scope
  const pagesQuote = findQuote(/(\d+\s*pages?|home|shop|hero|pricing|menu|waitlist)/i);
  if (pagesQuote) {
    confirmed.push({
      id: 'c-pages',
      title: 'Core Page Structure',
      quote: pagesQuote,
      priority: 3,
    });
  } else {
    missing.push({
      id: 'm-pages',
      title: 'Exact Page List & Sitemap',
      prompt: 'Which exact pages do we need in v1?',
      priority: 3,
    });
  }

  // 2. Primary Action / Conversion
  const actionQuote = findQuote(/(whatsapp|order|waitlist|book|form|checkout)/i);
  if (actionQuote) {
    confirmed.push({
      id: 'c-action',
      title: 'Primary User Action',
      quote: actionQuote,
      priority: 3,
    });
  } else {
    missing.push({
      id: 'm-action',
      title: 'Primary Conversion Flow',
      prompt: 'What should a visitor do when they land — buy, book, or message?',
      priority: 3,
    });
  }

  // 3. Content / Assets
  const assetQuote = findQuote(/(photos|copy|notion|logo|friday)/i);
  if (assetQuote) {
    confirmed.push({
      id: 'c-assets',
      title: 'Content & Asset Handoff',
      quote: assetQuote,
      priority: 2,
    });
  } else {
    missing.push({
      id: 'm-assets',
      title: 'Copy, Photos & Brand Assets Owner',
      prompt: 'Who is supplying final copy, product photos, and logo files?',
      priority: 3,
    });
  }

  // 4. Timeline
  const exactDateQuote = findQuote(/(may \d+|june \d+|\d{1,2}\/\d{1,2})/i);
  const softDateQuote = findQuote(/(next month|asap|jaldi)/i);
  if (exactDateQuote) {
    confirmed.push({
      id: 'c-date',
      title: 'Hard Launch Date',
      quote: exactDateQuote,
      priority: 3,
    });
  } else if (softDateQuote) {
    assumed.push({
      id: 'a-date',
      title: 'Target Window (~4 weeks)',
      note: `Client said "${softDateQuote.slice(0, 46)}..." — needs exact calendar date.`,
      priority: 2,
    });
  } else {
    missing.push({
      id: 'm-date',
      title: 'Target Launch Date',
      prompt: 'What is the exact calendar date you want this live?',
      priority: 3,
    });
  }

  // 5. Budget
  const budgetQuote = findQuote(/(budget|25k|\$\d+|rs\.?\s*\d+)/i);
  if (budgetQuote && !/baad mein/i.test(budgetQuote)) {
    assumed.push({
      id: 'a-budget',
      title: 'Indicative Budget Ceiling',
      note: `Mentioned "${budgetQuote}" — confirm milestone split (50/50).`,
      priority: 2,
    });
  } else {
    missing.push({
      id: 'm-budget',
      title: 'Approved Budget & Payment Split',
      prompt: 'What budget range is approved and does 50% upfront / 50% on launch work?',
      priority: 3,
    });
  }

  // 6. Always check Hosting/Domain & Definition of Done
  assumed.push({
    id: 'a-responsive',
    title: 'Mobile-first responsive layout',
    note: 'Standard checklist assumption — confirm if desktop admin view is needed.',
    priority: 1,
  });

  missing.push({
    id: 'm-domain',
    title: 'Domain, Hosting & Analytics Access',
    prompt: 'Do you already own the domain & hosting, or should we set them up?',
    priority: 2,
  });

  missing.push({
    id: 'm-dod',
    title: 'Revision Cap & Definition of Done',
    prompt: 'Confirm 2 rounds of revisions before v1 freeze?',
    priority: 2,
  });

  // Calculate clarity score deterministically
  const totalChecks = confirmed.length + assumed.length + missing.length;
  const rawScore = Math.round(
    ((confirmed.length * 1.0 + assumed.length * 0.45) / Math.max(1, totalChecks)) * 100 -
      redFlags.length * 4
  );
  const clarityScore = Math.max(18, Math.min(94, rawScore));

  // Ranked open items
  const openItems = [
    ...missing.map((m) => ({ ...m, kind: 'missing' })),
    ...assumed.map((a) => ({ ...a, kind: 'assumed', prompt: a.note })),
  ].sort((a, b) => b.priority - a.priority);

  return {
    projectType,
    clarityScore,
    redFlags,
    confirmed,
    assumed,
    missing,
    openItems,
    definitionOfDone:
      'Live on custom domain, mobile-checked across iOS/Android, all Confirmed items verified against client quotes, 2 revision rounds closed.',
  };
}

export const INITIAL_CHAT_OPEN_ITEMS = [
  {
    id: 'oi-1',
    title: 'Exact launch date',
    priority: 3,
    prompt: 'Bhai, "next month" ki exact launch date kya lock karein? 15th ya 30th?',
    resolved: false,
    answer: '18th May lock karte hain, 20th ko store opening hai.',
    briefTarget: 'Hard Launch Date: 18 May',
  },
  {
    id: 'oi-2',
    title: 'WhatsApp vs UPI checkout',
    priority: 3,
    prompt: 'Shop pe sirf WhatsApp order button chahiye ya Razorpay/UPI bhi?',
    resolved: false,
    answer: 'Abhi sirf WhatsApp order button rakho, UPI v2 mein karenge.',
    briefTarget: 'Checkout: WhatsApp order only (v1)',
  },
  {
    id: 'oi-3',
    title: 'Product photo count',
    priority: 2,
    prompt: 'Friday ko kitne products ki photos aayengi? 15-20 ya 100+?',
    resolved: false,
    answer: '24 kurtis aur 12 sarees — total 36 items hain.',
    briefTarget: 'Catalog Size: 36 SKU photos by Friday',
  },
];

export const DAILY_UPDATES = [
  {
    day: 'Day 01',
    date: '04 May',
    title: 'Wireframe & Sitemap Locked',
    note: 'Mapped all 4 pages (Home, Shop, About, Contact) and placed the sticky WhatsApp order CTA on mobile.',
    status: 'approved',
    reaction: 'Looks good — clean flow!',
    visualType: 'wireframe',
  },
  {
    day: 'Day 02',
    date: '05 May',
    title: 'Hero & Typography Pass',
    note: 'Loaded brand palette and tested 36-item grid spacing on 375px mobile viewport.',
    status: 'pending',
    reaction: null,
    visualType: 'palette',
  },
  {
    day: 'Day 03',
    date: '06 May',
    title: 'No Update Logged',
    note: 'Builder missed daily proof-of-work window. Automatically flagged on timeline for transparency.',
    status: 'missed',
    reaction: null,
    visualType: 'empty',
  },
  {
    day: 'Day 04',
    date: '07 May',
    title: 'WhatsApp Order Cart Hooked',
    note: 'Tapping "Order on WhatsApp" pre-fills SKU name, size, and price directly into chat.',
    status: 'change',
    reaction: 'Can we also add a coupon code box?',
    visualType: 'cart',
  },
];

export const FLOW_STEPS = [
  { step: '01', title: 'Paste request', detail: 'Drop raw WhatsApp, email, or Hinglish voice transcript.' },
  { step: '02', title: 'Detect type', detail: 'BriefLoop identifies storefront, SaaS, or custom build.' },
  { step: '03', title: 'Checklist diff', detail: 'Fixed domain checklist decides what is missing — not AI vibes.' },
  { step: '04', title: 'Draft brief', detail: 'Outputs Confirmed, Assumed, Missing + clarity score.' },
  { step: '05', title: 'Share link', detail: 'Client opens one clean URL. Zero login or onboarding.' },
  { step: '06', title: 'Two-way chat', detail: 'Open items become one-click prompts; answers stamp quotes.' },
  { step: '07', title: 'Freeze v1', detail: 'Lock milestones & Definition of Done before coding starts.' },
  { step: '08', title: 'Daily proof', detail: 'One screenshot + note per day. Missed days show honestly.' },
  { step: '09', title: 'Change control', detail: 'Out-of-scope asks trigger Accept / Price / Decline tags.' },
  { step: '10', title: 'Close & export', detail: 'Sign off against verbatim proof and export final invoice pack.' },
];

export const AUDIENCE_CARDS = [
  {
    role: 'Freelancers',
    tag: 'Solo builders',
    copy: 'Stop doing free discovery calls that turn into 40-message WhatsApp threads. Send one link, freeze v1, protect your weekends.',
    tilt: '-1.8deg',
    widthClass: 'md:w-[44%]',
  },
  {
    role: 'Small teams & agencies',
    tag: '2–12 people',
    copy: 'Account leads intake the brief; devs see exact client quotes instead of secondhand Slack summaries.',
    tilt: '1.4deg',
    widthClass: 'md:w-[50%] md:ml-auto',
  },
  {
    role: 'Non-technical clients',
    tag: 'Zero login',
    copy: 'No Jira, no Notion permissions, no forgotten passwords. Just open the link, answer 3 questions, react to daily screenshots.',
    tilt: '-1deg',
    widthClass: 'md:w-[48%] md:ml-[10%]',
  },
  {
    role: 'Intake managers',
    tag: 'Ops & scoping',
    copy: 'Standardize every incoming lead against a real checklist before a single hour is quoted.',
    tilt: '2.1deg',
    widthClass: 'md:w-[42%] md:ml-auto',
  },
];

export const TEAM_MEMBERS = [
  {
    name: 'Ronak Samal',
    role: 'Team Leader · Backend & Docs',
    passId: 'RSM-01',
    college: 'KR Mangalam University',
    note: 'Built the deterministic checklist engine, brief schema, and project architecture.',
    tilt: '-2.2deg',
  },
  {
    name: 'Krishna Kumar',
    role: 'Frontend & Tactile UI',
    passId: 'RSM-02',
    college: 'KR Mangalam University',
    note: 'Crafted the physical-desk interface, 3D paper interactions, and responsive flow.',
    tilt: '1.5deg',
  },
  {
    name: 'Arth Rana',
    role: 'AI & Extraction Logic',
    passId: 'RSM-03',
    college: 'KR Mangalam University',
    note: 'Designed Hinglish parsing, red-flag detection, and quote-to-evidence linking.',
    tilt: '-1.1deg',
  },
];
