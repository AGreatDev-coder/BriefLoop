export interface SampleFixture {
  id: string;
  label: string;
  lang: 'en' | 'hi' | 'hinglish';
  expectedType: 'website' | 'ecommerce' | 'app' | 'logo' | 'video';
  text: string;
}

export const SAMPLE_FIXTURES: SampleFixture[] = [
  // 10 English
  {
    id: 'en-1',
    label: 'SaaS Product Hunt Launch (EN)',
    lang: 'en',
    expectedType: 'website',
    text: 'We need a clean landing page for our B2B analytics website before May 18. Need hero, pricing, and waitlist form. Copy is ready in Notion. Budget $1,200.',
  },
  {
    id: 'en-2',
    label: 'Boutique Skincare Store (EN)',
    lang: 'en',
    expectedType: 'ecommerce',
    text: 'Looking for an online store for 18 skincare products with Shopify checkout and Instagram feed. Need it modern and quick, budget around $800.',
  },
  {
    id: 'en-3',
    label: 'Clinic Appointment App (EN)',
    lang: 'en',
    expectedType: 'app',
    text: 'Need a mobile app for Android and iOS where patients can book clinic slots and view their profile. Admin dashboard needed too. Budget $3,500.',
  },
  {
    id: 'en-4',
    label: 'Coffee Roaster Logo (EN)',
    lang: 'en',
    expectedType: 'logo',
    text: 'Need a minimal brand identity and wordmark logo for our coffee brand "Kala Roast". Need SVG and packaging print files by June 4. Budget $350.',
  },
  {
    id: 'en-5',
    label: 'Podcast Trailer Reel (EN)',
    lang: 'en',
    expectedType: 'video',
    text: 'Need 4 vertical 9:16 video edit reels from our 40-minute podcast footage. Make it modern and fast, unlimited revisions please, ASAP.',
  },
  {
    id: 'en-6',
    label: 'Architecture Portfolio Site (EN)',
    lang: 'en',
    expectedType: 'website',
    text: 'Need a 5 pages portfolio website for our studio (Home, Projects, About, Services, Contact) with a lead form. Photos are in Google Drive. Launch by May 28.',
  },
  {
    id: 'en-7',
    label: 'Sneaker Drop Shop (EN)',
    lang: 'en',
    expectedType: 'ecommerce',
    text: 'Building a sneaker drop shop with 12 products, cart, and Razorpay checkout. Need it sleek like that site we saw, budget is $950.',
  },
  {
    id: 'en-8',
    label: 'Gym Trainer Booking App (EN)',
    lang: 'en',
    expectedType: 'app',
    text: 'Want a web app for gym trainers with login, booking calendar, and client dashboard. Need it ASAP, budget around $2,000.',
  },
  {
    id: 'en-9',
    label: 'Fintech Monogram Logo (EN)',
    lang: 'en',
    expectedType: 'logo',
    text: 'Looking for a monogram logo and color palette for our fintech company "PayLedger". Need vector PDF and social assets. Budget $500.',
  },
  {
    id: 'en-10',
    label: 'YouTube Product Review Edit (EN)',
    lang: 'en',
    expectedType: 'video',
    text: 'Need a 8 minute YouTube video edit with motion graphics and captions. Raw clips are on Drive. Need it by Friday, budget $250.',
  },

  // 5 Hindi (Devanagari)
  {
    id: 'hi-1',
    label: 'कपड़ों की दुकान वेबसाइट (HI)',
    lang: 'hi',
    expectedType: 'ecommerce',
    text: 'मुझे अपनी कपड़ों की दुकान के लिए एक ऑनलाइन शॉप वेबसाइट बनवानी है। 4 पेज होंगे और व्हाट्सएप ऑर्डर बटन चाहिए। बजट 20 हज़ार रुपये है, अगले महीने तक चाहिए।',
  },
  {
    id: 'hi-2',
    label: 'रेस्टोरेंट मेनू साइट (HI)',
    lang: 'hi',
    expectedType: 'website',
    text: 'हमारे कैफे के लिए एक वेबसाइट चाहिए जिसमें मेनू दिखे और टेबल बुकिंग फॉर्म हो। फोटो शुक्रवार तक भेज देंगे। जल्दी चाहिए।',
  },
  {
    id: 'hi-3',
    label: 'कोचिंग मोबाइल ऐप (HI)',
    lang: 'hi',
    expectedType: 'app',
    text: 'कोचिंग क्लास के लिए एक एंड्रॉयड मोबाइल ऐप बनवाना है जिसमें लॉगिन और एडमिन डैशबोर्ड हो। बजट बाद में देखते हैं।',
  },
  {
    id: 'hi-4',
    label: 'ज्वेलरी ब्रांड लोगो (HI)',
    lang: 'hi',
    expectedType: 'logo',
    text: 'हमारे नए ब्रांड "सुवर्णा" के लिए एक बढ़िया लोगो और पैकेजिंग डिजाइन चाहिए। वेक्टर फाइल भी देना। बजट 8 हज़ार।',
  },
  {
    id: 'hi-5',
    label: 'शादी हाइलाइट रील (HI)',
    lang: 'hi',
    expectedType: 'video',
    text: 'हमें 60 सेकंड की 9:16 रील वीडियो एडिट करवानी है। सारी वीडियो क्लिप ड्राइव पर हैं, कल तक चाहिए।',
  },

  // 5 Hinglish
  {
    id: 'hg-1',
    label: 'Clothing Store (Hinglish)',
    lang: 'hinglish',
    expectedType: 'ecommerce',
    text: 'Bhai ek website chahiye mere clothing store ke liye, modern look aur simple navigation ho. 4 pages honge (Home, Shop, About, Contact) aur WhatsApp order button chahiye. Next month tak live karni hai, photos main Friday tak bhej dunga. Budget around 25k hai, ASAP start karte hain.',
  },
  {
    id: 'hg-2',
    label: 'Cafe Menu + Booking (Hinglish)',
    lang: 'hinglish',
    expectedType: 'website',
    text: 'Bro cafe ke liye ek site bana do, menu dikhe aur table booking form ho jaye. Simple sa rakhna, budget baad mein discuss karenge, jaldi chahiye.',
  },
  {
    id: 'hg-3',
    label: 'Salon Booking App (Hinglish)',
    lang: 'hinglish',
    expectedType: 'app',
    text: 'Bhai ek booking app banwana hai salon ke liye, Android aur iOS dono pe chale, admin panel bhi chahiye. Budget 50 hazaar tak hai.',
  },
  {
    id: 'hg-4',
    label: 'Streetwear Brand Logo (Hinglish)',
    lang: 'hinglish',
    expectedType: 'logo',
    text: 'Mere streetwear brand "KalaKriti" ke liye ek badhiya logo aur brand identity banwa do, SVG aur packaging files chahiye. Budget 12k.',
  },
  {
    id: 'hg-5',
    label: 'Fitness Creator Reels (Hinglish)',
    lang: 'hinglish',
    expectedType: 'video',
    text: 'Bhai 5 Instagram reels video edit karne hain 30 sec ke, raw clips bhej raha hoon. Modern aur fast rakhna, kal tak chahiye.',
  },
];
