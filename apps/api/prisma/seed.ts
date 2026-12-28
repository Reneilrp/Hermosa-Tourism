import 'dotenv/config';
import crypto from 'node:crypto';
import { PrismaClient, type HalalTier, type PoiCategory } from '@prisma/client';

const prisma = new PrismaClient();

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function signSeedVoucher(bookingRef: string): string {
  const secret = process.env.VOUCHER_SIGNING_SECRET?.trim() || 'dev-vintago-voucher-secret-change-in-production';
  const sig = crypto.createHmac('sha256', secret).update(bookingRef).digest('hex').slice(0, 24);
  return `VINTAGO://VOUCHER/${bookingRef}/${sig}`;
}

async function main() {
  // 1. Platform Settings Singleton
  await prisma.platformSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      gcashAccountName: 'Zamboanga City Tourism & Heritage Treasury',
      gcashNumber: '0917 882 2656',
      mayaAccountName: 'Zamboanga City Tourism & Heritage Treasury',
      mayaNumber: '0918 882 2656',
      landbankAccountName: 'City Government of Zamboanga — Tourism Trust Fund',
      landbankAccountNumber: '0192-1044-88',
      landbankInstructions:
        'Deposit exact tour total at any LandBank branch or via Link.BizPortal and upload your validated deposit slip / Statement of Account (SOA) for Treasury clearance.',
      tourismDeskHotline: '+63 62 991 2656',
    },
  });

  // 2. Dev-Only Role Accounts (guarded against production auto-seed)
  let adminUserId: string | null = null;
  let merchantUserId: string | null = null;
  let guideUserId: string | null = null;
  let touristUserId: string | null = null;

  const allowDemoSeed = process.env.NODE_ENV !== 'production' || process.argv.includes('--seed-demo');
  if (allowDemoSeed) {
    const adminUser = await prisma.user.upsert({
      where: { email: 'admin@vintago.ph' },
      update: {},
      create: {
        email: 'admin@vintago.ph',
        passwordHash: hashPasswordSync('VintaGo2026!'),
        fullName: 'Engr. Nur-Hassan Ahmad',
        phone: '+63 62 991 2656',
        nationality: 'Philippines / Zamboanga City',
        role: 'admin',
        persona: 'halal_tourist',
      },
    });
    adminUserId = adminUser.id;

    const merchantUser = await prisma.user.upsert({
      where: { email: 'merchant@vintago.ph' },
      update: {},
      create: {
        email: 'merchant@vintago.ph',
        passwordHash: hashPasswordSync('Merchant2026!'),
        fullName: 'Ahmad bin Abdullah',
        phone: '+63 62 991 3344',
        nationality: 'Philippines / Zamboanga City',
        role: 'merchant',
        persona: 'halal_tourist',
      },
    });
    merchantUserId = merchantUser.id;

    const guideUser = await prisma.user.upsert({
      where: { email: 'guide@vintago.ph' },
      update: {},
      create: {
        email: 'guide@vintago.ph',
        passwordHash: hashPasswordSync('Guide2026!'),
        fullName: 'Ustadz Yasser Al-Husseini',
        phone: '+63 917 882 1100',
        nationality: 'Philippines / Zamboanga City',
        role: 'guide',
        persona: 'halal_tourist',
      },
    });
    guideUserId = guideUser.id;

    const touristUser = await prisma.user.upsert({
      where: { email: 'tourist@vintago.ph' },
      update: {},
      create: {
        email: 'tourist@vintago.ph',
        passwordHash: hashPasswordSync('Tourist2026!'),
        fullName: 'Nurul Huda binti Salleh',
        phone: '+60 19 888 2233',
        nationality: 'Malaysia / BIMP-EAGA',
        role: 'tourist',
        persona: 'halal_tourist',
        locale: 'ms',
        currency: 'MYR',
      },
    });
    touristUserId = touristUser.id;
  }

  // 3. Amenities Catalog (18 core amenities)
  const amenityDefs = [
    { code: 'massive_wudu', label: 'Grand Multi-Station Ablution Area', icon: 'water' },
    { code: 'wudu_area', label: 'Running Water Wudu Stations', icon: 'water' },
    { code: 'female_section', label: 'Dedicated Female Prayer Hall/Mezzanine', icon: 'people' },
    { code: 'air_conditioned', label: 'Air-Cooled Prayer Halls', icon: 'snow' },
    { code: 'parking', label: 'Visitor Parking Available', icon: 'car' },
    { code: 'qibla_aligned', label: 'Precision Aligned Qibla Mihrab', icon: 'compass' },
    { code: 'wheelchair', label: 'Wheelchair Accessible Ramps', icon: 'body' },
    { code: 'near_wmsu', label: 'Walking Distance to WMSU Campus', icon: 'school' },
    { code: 'heritage_marker', label: 'Official NHCP Heritage Marker', icon: 'ribbon' },
    { code: 'halal_kitchen', label: '100% Halal Certified Kitchen', icon: 'checkmark-circle' },
    { code: 'prayer_room', label: 'Customer Musalla / Prayer Room', icon: 'moon' },
    { code: 'alcohol_free', label: 'Strictly No Alcohol Served', icon: 'ban' },
    { code: 'muslim_owned', label: '100% Muslim-Owned & Operated', icon: 'heart-circle' },
    { code: 'halal_meat', label: 'Fresh Halal Butchered Meat', icon: 'checkmark-circle' },
    { code: 'market_musalla', label: 'Market Musalla Available', icon: 'moon' },
    { code: 'card_payments', label: 'Cash & GCash Accepted', icon: 'card' },
    { code: 'guided_tours', label: 'Guided Cultural Tours', icon: 'mic' },
    { code: 'family_friendly', label: 'Courtyards & Open Gardens', icon: 'people' },
  ];

  const amenityMap = new Map<string, string>();
  for (const a of amenityDefs) {
    const row = await prisma.amenity.upsert({
      where: { code: a.code },
      update: { label: a.label, icon: a.icon },
      create: a,
    });
    amenityMap.set(a.code, row.id);
  }

  // 4. All 27 Authentic Legacy POIs + 2 Catholic Shrine POIs (29 Total across 7 Provinces)
  type SeedPoi = {
    customId: string;
    slug: string;
    name: string;
    category: PoiCategory;
    tier: HalalTier;
    region?: string;
    province?: string;
    cityMunicipality?: string;
    latitude: number;
    longitude: number;
    address: string;
    phone?: string;
    cuisine?: string;
    priceRange?: string;
    operatingHours?: string;
    imageUrl?: string;
    description: string;
    popularItems?: string[];
    rating: number;
    reviewCount: number;
    isMuslimFriendly?: boolean;
    hasSeparateCooking?: boolean;
    hasPrayerRoom?: boolean;
    supplierName?: string;
    supplierLocation?: string;
    accreditationNumber?: string;
    mayorsPermitNumber?: string;
    dtiSecRegistration?: string;
    ra9593Compliant?: boolean;
    isPromoted?: boolean;
    promotionTier?: 'organic' | 'featured' | 'sponsored';
    ownerUserId?: string | null;
    amenities: string[];
    cert?: { certBody: string; certNumber: string; validUntil: string };
    reviews?: Array<{ authorName: string; rating: number; comment: string; dishTags?: string[] }>;
  };

  const poiDefs: SeedPoi[] = [
    {
      customId: 'poi-sadik-grand-mosque',
      slug: 'sadik-grand-mosque-mercedes',
      name: 'Sadik Grand Mosque (Mercedes)',
      category: 'worship',
      tier: 'tier1',
      latitude: 6.958,
      longitude: 122.14,
      address: 'MCLL Highway, Barangay Mercedes, Zamboanga City',
      phone: '+63 62 991 9900',
      cuisine: 'Largest Grand Mosque in Zamboanga City',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours (All 5 Prayers, Jumuah & Eid)',
      imageUrl: '/images/SadikGrandMosque.webp',
      description:
        'The largest and most majestic Grand Mosque in Zamboanga City, located in Barangay Mercedes. Renowned for its golden-green central domes, towering minarets, and expansive multi-tiered prayer hall.',
      popularItems: ['Friday Congregational Jumuah', 'Islamic Educational Center', 'Free Zamzam & Date Dispensary'],
      rating: 5.0,
      reviewCount: 920,
      hasPrayerRoom: true,
      amenities: ['massive_wudu', 'female_section', 'air_conditioned', 'parking', 'qibla_aligned', 'wheelchair'],
      cert: { certBody: 'Zamboanga City Islamic Council & NCMF', certNumber: 'MOSQ-ZAM-SADIK-01', validUntil: '2030-12-31' },
      reviews: [
        {
          authorName: 'Dr. Faisal Rahman',
          rating: 5,
          comment:
            'Truly the crowning jewel of Islamic architecture in Zamboanga City! The Sadik Grand Mosque in Mercedes is immensely spacious, impeccably clean, and the acoustics during prayer are awe-inspiring.',
          dishTags: ['Sadik Grand Mosque', 'Mercedes Landmark'],
        },
      ],
    },
    {
      customId: 'poi-baliwasan-mosque',
      slug: 'masjid-baliwasan-wmsu',
      name: 'Masjid Baliwasan (WMSU Campus Mosque)',
      category: 'worship',
      tier: 'tier1',
      latitude: 6.9142,
      longitude: 122.059,
      address: 'Normal Road / Baliwasan Chico, Zamboanga City (Near WMSU)',
      phone: '+63 62 991 7711',
      cuisine: 'University District Community Mosque',
      priceRange: 'Free',
      operatingHours: 'Open Daily (All 5 Prayers)',
      imageUrl: '/images/SadikGrandMosque2.jpg',
      description:
        'Convenient community mosque located right beside the WMSU Main Campus in Baliwasan. Frequented by university students, faculty, and local residents for daily prayers and Friday Jumuah.',
      popularItems: ['Student Halal Study Circle', 'Daily Congregational Prayers'],
      rating: 4.9,
      reviewCount: 310,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'near_wmsu', 'qibla_aligned'],
      cert: { certBody: 'Baliwasan Islamic Association', certNumber: 'MOSQ-ZAM-BAL-07', validUntil: '2028-12-31' },
    },
    {
      customId: 'poi-taluksangay',
      slug: 'taluksangay-historic-mosque',
      name: 'Taluksangay Historic Mosque (Est. 1885)',
      category: 'worship',
      tier: 'tier1',
      latitude: 6.9555,
      longitude: 122.1795,
      address: 'Taluksangay Road, Barangay Taluksangay, Zamboanga City',
      phone: '+63 62 992 1122',
      cuisine: 'Oldest Mosque in Western Mindanao (Est. 1885)',
      priceRange: 'Free',
      operatingHours: 'Open Daily (04:30 AM - 08:30 PM)',
      imageUrl: '/images/TaluksangayMosque.jpg',
      description:
        'Built in 1885 by Hadji Abdullah Maas Nuno, Taluksangay Mosque is the oldest historical mosque in Zamboanga and Western Mindanao. Famous for its emerald green minarets and peaceful coastal village ambiance.',
      popularItems: ['Historical Heritage Tour', 'Community Assembly'],
      rating: 4.9,
      reviewCount: 512,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'heritage_marker', 'parking'],
      cert: { certBody: 'National Historical Commission of the Philippines', certNumber: 'MOSQ-ZAM-1885-01', validUntil: '2035-12-31' },
    },
    {
      customId: 'poi-bay-tal-mal',
      slug: 'baitul-maal-halal-bistro',
      name: 'Baitul Maal Native Halal Bistro',
      category: 'dining',
      tier: 'tier1',
      isMuslimFriendly: true,
      hasSeparateCooking: true,
      hasPrayerRoom: true,
      supplierName: 'Mindanao Halal Livestock & Agro Producers',
      supplierLocation: 'Barangay San Roque, Zamboanga City',
      accreditationNumber: 'DOT-RO9-ACC-2026-042',
      mayorsPermitNumber: 'MP-ZC-2026-8819',
      dtiSecRegistration: 'DTI-BN-2026-00912',
      ra9593Compliant: true,
      isPromoted: true,
      promotionTier: 'featured',
      ownerUserId: merchantUserId,
      latitude: 6.915,
      longitude: 122.0735,
      address: 'Mayor Jaldon St, Downtown, Zamboanga City',
      phone: '+63 62 991 3344',
      cuisine: 'Authentic Tausug Specialties (Tiula Itum, Kulma, Pyanggang)',
      priceRange: '₱₱',
      operatingHours: '10:00 AM - 09:30 PM',
      imageUrl: '/images/dish-tiula-itum.jpg',
      description:
        'The premier Halal dining restaurant in Zamboanga City for authentic Tausug royalty cuisine. Renowned for its rich Tiula Itum (black beef soup infused with charred coconut), Beef Kulma, and Chicken Pyanggang.',
      popularItems: ['Royal Beef Tiula Itum', 'Chicken Pyanggang in Burnt Coconut', 'Beef Kulma with Fragrant Rice', 'Spiced Liyabihan'],
      rating: 4.9,
      reviewCount: 450,
      amenities: ['halal_kitchen', 'prayer_room', 'wudu_area', 'alcohol_free', 'air_conditioned'],
      cert: { certBody: 'NCMF Halal Certified Kitchen', certNumber: 'NCMF-ZAM-2024-114', validUntil: '2027-12-31' },
      reviews: [
        {
          authorName: 'Nadia Hassan',
          rating: 5,
          comment: 'The best Tiula Itum in Zamboanga! The beef was so tender and the broth rich with roasted pamapa. Clean prayer room upstairs.',
          dishTags: ['Tiula Itum', 'Chicken Pyanggang'],
        },
      ],
    },
    {
      customId: 'poi-jimmys-satti',
      slug: 'ymmij-traditional-satti-haus',
      name: 'Ymmij Traditional Satti Haus',
      category: 'dining',
      tier: 'tier2',
      isMuslimFriendly: true,
      hasSeparateCooking: true,
      hasPrayerRoom: false,
      supplierName: 'Zamboanga Native Poultry Farm',
      supplierLocation: 'Barangay Guiwan, Zamboanga City',
      accreditationNumber: 'DOT-RO9-ACC-2026-077',
      mayorsPermitNumber: 'MP-ZC-2026-7241',
      dtiSecRegistration: 'DTI-BN-2026-04821',
      ra9593Compliant: true,
      isPromoted: true,
      promotionTier: 'featured',
      latitude: 6.9105,
      longitude: 122.0745,
      address: 'Pilar Street, Downtown Zamboanga City',
      phone: '+63 62 992 5566',
      cuisine: 'Iconic Zamboanga Halal Satti & Barbecue',
      priceRange: '₱',
      operatingHours: '06:00 AM - 08:00 PM',
      imageUrl: '/images/dish-satti.jpg',
      description:
        "Legendary Muslim-owned satti house in downtown Zamboanga. Serving morning rice cubes (ta'mu) drenched in signature sweet-and-spicy thick red satti sauce with grilled halal beef and chicken skewers.",
      popularItems: ['Spicy Halal Beef Satti', "Chicken Skewers with Ta'mu", 'Sweet-Spicy Satti Broth Bowl'],
      rating: 4.8,
      reviewCount: 380,
      amenities: ['muslim_owned', 'halal_meat', 'alcohol_free'],
      cert: { certBody: 'Muslim-Owned & Operated Enterprise', certNumber: 'MO-ZAM-SATTI-01', validUntil: '2027-12-31' },
    },
    {
      customId: 'poi-dennis-coffee',
      slug: 'sinned-highland-coffee-oasis',
      name: 'Sinned Highland Coffee Oasis',
      category: 'dining',
      tier: 'tier2',
      isMuslimFriendly: true,
      hasSeparateCooking: true,
      hasPrayerRoom: true,
      supplierName: 'Sulu Organic Robusta Growers Cooperative',
      supplierLocation: 'Panamao, Sulu & San Jose, Zamboanga',
      accreditationNumber: 'DOT-RO9-ACC-2026-115',
      mayorsPermitNumber: 'MP-ZC-2026-5541',
      dtiSecRegistration: 'DTI-BN-2026-08819',
      ra9593Compliant: true,
      isPromoted: true,
      promotionTier: 'featured',
      latitude: 6.921,
      longitude: 122.062,
      address: 'San Jose Road, Barangay San Jose, Zamboanga City',
      phone: '+63 62 991 4488',
      cuisine: 'Authentic Tausug Coffee (Kahawa Sug) & Native Pastries',
      priceRange: '₱₱',
      operatingHours: '08:00 AM - 10:00 PM',
      imageUrl: '/images/dish-kahawa-sug.jpg',
      description:
        'Iconic heritage cafe celebrating the rich coffee and culinary traditions of Sulu. Famous for authentic Kahawa Sug (Sulu native coffee), Jaa, Bangbang Sug pastries, and warm garden ambiance.',
      popularItems: ['Kahawa Sug Native Brew', 'Bangbang Sug Pastry Platter', 'Durian Coffee', 'Beef Kulma Rice'],
      rating: 4.9,
      reviewCount: 340,
      amenities: ['muslim_owned', 'prayer_room', 'alcohol_free', 'air_conditioned'],
      cert: { certBody: 'Muslim-Owned Cultural Heritage Cafe', certNumber: 'MO-ZAM-DCG-05', validUntil: '2027-10-31' },
    },
    {
      customId: 'poi-al-sultan',
      slug: 'sultanate-halal-kitchen-bakeshop',
      name: 'Sultanate Halal Kitchen & Bakeshop',
      category: 'dining',
      tier: 'tier1',
      isMuslimFriendly: true,
      hasSeparateCooking: true,
      hasPrayerRoom: true,
      supplierName: 'Al-Barakah Halal Cold Chain Logistics',
      supplierLocation: 'Veterans Ave, Zamboanga City',
      accreditationNumber: 'DOT-RO9-ACC-2026-059',
      mayorsPermitNumber: 'MP-ZC-2026-3391',
      dtiSecRegistration: 'DTI-BN-2026-01994',
      ra9593Compliant: true,
      isPromoted: false,
      promotionTier: 'organic',
      latitude: 6.9175,
      longitude: 122.078,
      address: 'Veterans Avenue, Downtown, Zamboanga City',
      phone: '+63 62 992 3344',
      cuisine: 'Middle Eastern, Tausug & Halal Pastries',
      priceRange: '₱₱',
      operatingHours: '09:00 AM - 09:00 PM',
      imageUrl: '/images/dish-tiula-itum.jpg',
      description:
        'Renowned Halal dining destination on Veterans Avenue featuring savory Biryani, Shawarma platters, Tiula Itum, and freshly baked Middle Eastern & Tausug halal pastries.',
      popularItems: ['Chicken Mandi & Biryani', 'Beef Tiula Itum Platter', 'Fresh Baklava & Native Cakes'],
      rating: 4.8,
      reviewCount: 290,
      amenities: ['halal_kitchen', 'prayer_room', 'wudu_area', 'alcohol_free'],
      cert: { certBody: 'NCMF Certified Halal Dining', certNumber: 'NCMF-ZAM-2024-189', validUntil: '2027-11-30' },
    },
    {
      customId: 'poi-mano-mano',
      slug: 'ralava-mano-mano-seafood-grill',
      name: 'Ralava Mano-Mano Seafood Grill',
      category: 'dining',
      tier: 'tier2',
      isMuslimFriendly: true,
      hasSeparateCooking: true,
      hasPrayerRoom: true,
      supplierName: 'Zamboanga Fisherfolk Cooperative & Recodo Fisheries',
      supplierLocation: 'Barangay Recodo & San Jose Gusu, Zamboanga City',
      accreditationNumber: 'DOT-RO9-ACC-2026-088',
      mayorsPermitNumber: 'MP-ZC-2026-6632',
      dtiSecRegistration: 'SEC-CS2026-11902',
      ra9593Compliant: true,
      isPromoted: true,
      promotionTier: 'featured',
      latitude: 6.916,
      longitude: 122.068,
      address: 'Gov. Alvarez Street, Zamboanga City',
      phone: '+63 62 991 7766',
      cuisine: 'Grilled Pyanggang, Charcoal Seafood & Curacha',
      priceRange: '₱₱',
      operatingHours: '11:00 AM - 10:00 PM',
      imageUrl: '/images/dish-curacha.jpg',
      description:
        'Casual open-air native barbecue and seafood grill specializing in Pyanggang chicken charred over coconut husks, Curacha in Ralava Halal sauce, and grilled tuna belly.',
      popularItems: ['Charcoal Grilled Chicken Pyanggang', 'Grilled Tuna Panga', 'Curacha in Ralava Sauce'],
      rating: 4.7,
      reviewCount: 260,
      amenities: ['muslim_owned', 'halal_meat', 'alcohol_free'],
      cert: { certBody: 'Muslim-Owned Halal Enterprise', certNumber: 'MO-ZAM-MMG-08', validUntil: '2027-08-31' },
    },
    {
      customId: 'poi-canelar',
      slug: 'canelar-souk-heritage-market',
      name: 'Canelar Souk & Heritage Market',
      category: 'market',
      tier: 'tier2',
      isMuslimFriendly: true,
      hasPrayerRoom: true,
      supplierName: 'BIMP-EAGA Cross-Border Halal Traders',
      supplierLocation: 'Canelar Wharf Access, Zamboanga City',
      accreditationNumber: 'DOT-RO9-ACC-2026-021',
      mayorsPermitNumber: 'MP-ZC-2026-1044',
      dtiSecRegistration: 'DTI-BN-2026-00331',
      ra9593Compliant: true,
      latitude: 6.9185,
      longitude: 122.0715,
      address: 'Mayor Jaldon St, Canelar, Zamboanga City',
      phone: '+63 62 993 7890',
      cuisine: 'Malaysian/Indonesian Halal Imports & Yakan Weaves',
      priceRange: '₱',
      operatingHours: '08:00 AM - 07:00 PM',
      imageUrl: '/images/fort-pilar.jpg',
      description:
        'Famous trade market in Canelar operated by Muslim merchants featuring imported Halal Malaysian treats, Indonesian Sambal, Medjool and Ajwa dates, authentic Yakan tapestries, and traditional brassware.',
      popularItems: ['Imported Malaysian White Coffee & Treats', 'Medina Ajwa Dates', 'Authentic Sambal Paste', 'Yakan Weaves'],
      rating: 4.8,
      reviewCount: 420,
      amenities: ['muslim_owned', 'market_musalla', 'card_payments'],
    },
    {
      customId: 'poi-fort-pilar',
      slug: 'fort-pilar-national-museum',
      name: 'National Museum – Fort Pilar & Cultural Heritage',
      category: 'cultural',
      tier: 'tier1',
      hasPrayerRoom: true,
      latitude: 6.903,
      longitude: 122.0815,
      address: 'Fort Pilar, Sta. Barbara, Zamboanga City',
      phone: '+63 62 996 7788',
      cuisine: 'Mindanao Islamic Arts & Maritime Ethnography',
      priceRange: '₱',
      operatingHours: '09:00 AM - 05:00 PM (Closed Mondays)',
      imageUrl: '/images/fort-pilar.jpg',
      description:
        'Historic 17th-century fortress housing museum galleries dedicated to Mindanao Islamic arts, Sama-Bajau maritime culture, traditional vinta boats, and Yakan weaving traditions.',
      popularItems: ['Islamic Maritime Trade Gallery', 'Sama-Bajau Boat Exhibits', 'Yakan Textile Gallery'],
      rating: 4.9,
      reviewCount: 480,
      amenities: ['prayer_room', 'wudu_area', 'guided_tours', 'family_friendly'],
    },
    // 6 Zamboanga City Community Mosques
    ...[
      { customId: 'poi-sta-barbara', slug: 'masjid-sta-barbara', name: 'Masjid Sta. Barbara (Central District Mosque)', latitude: 6.911, longitude: 122.0805, address: 'N. Valderrosa St, Barangay Sta. Barbara, Zamboanga City', phone: '+63 62 991 3322', cuisine: 'Historic Central District Mosque', rating: 4.8, reviewCount: 420 },
      { customId: 'poi-rio-hondo', slug: 'masjid-rio-hondo', name: 'Masjid Rio Hondo (Riverbank Mosque)', latitude: 6.906, longitude: 122.083, address: 'Rio Hondo Main Road (near River Bridge), Zamboanga City', phone: '+63 62 991 8877', cuisine: 'Rio Hondo Community Mosque on Land', rating: 4.7, reviewCount: 230 },
      { customId: 'poi-campo-muslim', slug: 'masjid-campo-muslim', name: 'Masjid Campo Muslim', latitude: 6.908, longitude: 122.064, address: 'Campo Muslim Main Street, Zamboanga City', phone: '+63 62 991 4455', cuisine: 'Large Community District Mosque', rating: 4.8, reviewCount: 340 },
      { customId: 'poi-kasanyangan-mosque', slug: 'masjid-kasanyangan', name: 'Masjid Kasanyangan', latitude: 6.918, longitude: 122.089, address: 'Barangay Kasanyangan, Zamboanga City', phone: '+63 62 992 6677', cuisine: 'Eastern Suburb Community Mosque', rating: 4.7, reviewCount: 190 },
      { customId: 'poi-mampang-mosque', slug: 'masjid-mampang', name: 'Masjid Mampang', latitude: 6.928, longitude: 122.124, address: 'Mampang Coastal Road, Barangay Mampang, Zamboanga City', phone: '+63 62 993 1188', cuisine: 'Coastal District Mosque', rating: 4.8, reviewCount: 260 },
      { customId: 'poi-arena-blanco-mosque', slug: 'masjid-arena-blanco', name: 'Masjid Arena Blanco', latitude: 6.892, longitude: 122.145, address: 'Barangay Arena Blanco, Zamboanga City', phone: '+63 62 994 2299', cuisine: 'South-Eastern Coastal Mosque', rating: 4.7, reviewCount: 210 },
    ].map<SeedPoi>((m) => ({
      ...m,
      category: 'worship',
      tier: 'tier1',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours',
      imageUrl: '/images/SadikGrandMosque.webp',
      description: `Community mosque in ${m.address} providing daily prayers, wudu ablution stations, and Friday congregational Khutbah.`,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'qibla_aligned'],
    })),
    // 11 Regional POIs across Basilan, Sulu, Tawi-Tawi, Zamboanga del Norte, Zamboanga del Sur, Zamboanga Sibugay
    {
      customId: 'poi-isabela-grand-mosque',
      slug: 'kaumpurnah-grand-mosque-isabela',
      name: 'Kaumpurnah Grand Mosque (Isabela City)',
      category: 'worship',
      tier: 'tier1',
      region: 'BARMM',
      province: 'Basilan',
      cityMunicipality: 'Isabela City',
      latitude: 6.7042,
      longitude: 121.9715,
      address: 'Barangay Kaumpurnah, Isabela City, Basilan',
      phone: '+63 62 200 3421',
      cuisine: 'Premier Grand Masjid of Isabela City',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours (5 Daily Prayers)',
      imageUrl: '/images/SadikGrandMosque2.jpg',
      description: 'The central and largest Grand Mosque of Isabela City, Basilan with spacious wudu amenities for travelers.',
      popularItems: ['Friday Jumuah Prayers', 'Madrasah Educational Library', 'Traveler Wudu Facilities'],
      rating: 4.9,
      reviewCount: 310,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'qibla_aligned', 'parking'],
    },
    {
      customId: 'poi-malamawi-halal-dining',
      slug: 'malamawi-white-beach-halal-pavilion',
      name: 'Malamawi White Beach Halal Pavilion',
      category: 'dining',
      tier: 'tier2',
      region: 'BARMM',
      province: 'Basilan',
      cityMunicipality: 'Isabela City (Malamawi Island)',
      latitude: 6.728,
      longitude: 121.954,
      address: 'Malamawi Island, Isabela City, Basilan',
      phone: '+63 917 554 8820',
      cuisine: 'Fresh Catch Halal Grilled Seafood & Yakan Delicacies',
      priceRange: '₱₱',
      operatingHours: '07:00 AM - 06:00 PM Daily',
      imageUrl: '/images/dish-curacha.jpg',
      description: 'Premier coastal eco-tourism pavilion in Basilan offering 100% Muslim-owned grilled yellowfin tuna belly, curried mud crabs, and fresh coconut refreshments.',
      popularItems: ['Grilled Yellowfin Tuna', 'Spiced Mud Crabs in Coconut Milk', 'Fresh Buko Juice', 'Yakan Rice Cakes'],
      rating: 4.85,
      reviewCount: 240,
      hasPrayerRoom: true,
      amenities: ['muslim_owned', 'alcohol_free', 'prayer_room', 'family_friendly'],
    },
    {
      customId: 'poi-lamitan-datu-kalun',
      slug: 'datu-kalun-cultural-center-lamitan',
      name: 'Datu Kalun Cultural Center & Lamitan Masjid',
      category: 'cultural',
      tier: 'tier1',
      region: 'BARMM',
      province: 'Basilan',
      cityMunicipality: 'Lamitan City',
      latitude: 6.618,
      longitude: 122.132,
      address: 'Plaza Datu Kalun, Centro, Lamitan City, Basilan',
      phone: '+63 62 200 8899',
      cuisine: 'Yakan & Moro Cultural Heritage Center',
      priceRange: 'Free',
      operatingHours: '08:00 AM - 05:00 PM (Monday - Saturday)',
      imageUrl: '/images/fort-pilar.jpg',
      description: 'Commemorating the famous Yakan leader Datu Kalun, showcasing intricate Yakan Tennun weaving patterns, historical artifacts, and an adjacent community prayer space.',
      popularItems: ['Yakan Handwoven Textiles', 'Lami-Lamihan Festival Exhibit', 'Traditional Moro Brassware'],
      rating: 4.8,
      reviewCount: 195,
      hasPrayerRoom: true,
      amenities: ['heritage_marker', 'guided_tours', 'prayer_room'],
    },
    {
      customId: 'poi-masjid-tulay-jolo',
      slug: 'masjid-tulay-jolo-grand-mosque',
      name: 'Masjid Tulay (Jolo Grand Mosque)',
      category: 'worship',
      tier: 'tier1',
      region: 'BARMM',
      province: 'Sulu',
      cityMunicipality: 'Jolo',
      latitude: 6.0545,
      longitude: 121.002,
      address: 'Barangay Tulay, Jolo, Sulu',
      phone: '+63 85 341 2200',
      cuisine: 'Oldest & Largest Grand Mosque in Sulu Province',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours Daily',
      imageUrl: '/images/TaluksangayMosque.jpg',
      description: 'First constructed in 1884, Masjid Tulay is the historic spiritual epicenter of Sulu accommodating up to 5,000 worshippers.',
      popularItems: ['Grand Jumuah Assembly', 'Sultanate Historical Archives', 'Ablution Courtyard'],
      rating: 4.95,
      reviewCount: 520,
      hasPrayerRoom: true,
      amenities: ['massive_wudu', 'female_section', 'heritage_marker', 'qibla_aligned'],
    },
    {
      customId: 'poi-jolo-satti-culinary',
      slug: 'sultans-traditional-tausug-satti-jolo',
      name: "Sultan's Traditional Tausug Satti & Coffee House",
      category: 'dining',
      tier: 'tier2',
      region: 'BARMM',
      province: 'Sulu',
      cityMunicipality: 'Jolo',
      latitude: 6.052,
      longitude: 121.0045,
      address: 'Serantes St, Walled City, Jolo, Sulu',
      phone: '+63 919 883 4410',
      cuisine: 'Authentic Sulu Satti, Kahawa Sug & Bangbang Moro',
      priceRange: '₱',
      operatingHours: '05:30 AM - 08:00 PM Daily',
      imageUrl: '/images/dish-satti.jpg',
      description: "The premier breakfast institution in Jolo serving fiery sweet-and-spicy satti sauce with beef skewers, ta'mu, authentic Kahawa Sug, and traditional Bangbang Sug pastries.",
      popularItems: ['Beef & Liver Satti Sticks', 'Kahawa Sug Fine Roast Coffee', 'Bangbang Sug Pastry Platter', 'Tiula Itum Lunch Set'],
      rating: 4.9,
      reviewCount: 380,
      amenities: ['muslim_owned', 'alcohol_free', 'halal_meat', 'card_payments'],
    },
    {
      customId: 'poi-sheik-makhdum-mosque',
      slug: 'sheik-karimul-makhdum-mosque-simunul',
      name: 'Sheik Karimul Makhdum Mosque (Tubig Indangan)',
      category: 'worship',
      tier: 'tier1',
      region: 'BARMM',
      province: 'Tawi-Tawi',
      cityMunicipality: 'Simunul',
      latitude: 4.8833,
      longitude: 119.8167,
      address: 'Barangay Tubig Indangan, Simunul Island, Tawi-Tawi',
      phone: '+63 68 268 1111',
      cuisine: 'First and Oldest Mosque in the Philippines (Est. 1380 AD)',
      priceRange: 'National Cultural Treasure (Free)',
      operatingHours: 'Open 24 Hours (Historic Pilgrim Site)',
      imageUrl: '/images/TaluksangayMosque.jpg',
      description: 'Declared a National Historical Landmark and National Cultural Treasure, established in 1380 AD by Sheik Karimul Makhdum with the original 600-year-old wooden Ipil pillars.',
      popularItems: ['Original 1380 AD Sacred Ipil Pillars', 'Sheik Makhdum Historical Shrine', 'Pilgrim Ablution Wells'],
      rating: 5.0,
      reviewCount: 740,
      hasPrayerRoom: true,
      amenities: ['heritage_marker', 'wudu_area', 'female_section', 'guided_tours', 'qibla_aligned'],
      cert: { certBody: 'National Historical Commission of the Philippines & NCMF', certNumber: 'NHCP-NCMF-1380-PHIL-01', validUntil: '2035-12-31' },
    },
    {
      customId: 'poi-bongao-central-masjid',
      slug: 'bongao-capital-central-mosque',
      name: 'Bongao Capital Central Mosque & Musalla',
      category: 'worship',
      tier: 'tier1',
      region: 'BARMM',
      province: 'Tawi-Tawi',
      cityMunicipality: 'Bongao',
      latitude: 5.031,
      longitude: 119.7735,
      address: 'Djaul St, Poblacion, Bongao, Tawi-Tawi',
      phone: '+63 68 268 2233',
      cuisine: 'Central Masjid of Tawi-Tawi Capital',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours Daily',
      imageUrl: '/images/SadikGrandMosque.webp',
      description: 'The vibrant provincial center of worship in Bongao, Tawi-Tawi located near Bongao Chinese Pier and the municipal market.',
      popularItems: ['Congregational Prayers', 'Seafront Traveler Ablution Station', 'Madrasah'],
      rating: 4.88,
      reviewCount: 290,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'qibla_aligned', 'air_conditioned'],
    },
    {
      customId: 'poi-tawi-tawi-seafront-dining',
      slug: 'bongao-harbor-halal-seafood-house',
      name: 'Bongao Harbor Halal Seafood House',
      category: 'dining',
      tier: 'tier2',
      region: 'BARMM',
      province: 'Tawi-Tawi',
      cityMunicipality: 'Bongao',
      latitude: 5.029,
      longitude: 119.771,
      address: 'Chinese Pier Boardwalk, Bongao, Tawi-Tawi',
      phone: '+63 920 445 1199',
      cuisine: 'Sama-Badjao & Tausug Exotic Seafood Delights',
      priceRange: '₱₱',
      operatingHours: '10:00 AM - 09:30 PM Daily',
      imageUrl: '/images/dish-curacha.jpg',
      description: 'Overlooking the turquoise Celebes Sea, serving fresh mantis shrimp, deep-sea lobster, curried octopus, and Syanglag prepared under strict Halal guidelines.',
      popularItems: ['Steamed Mantis Shrimp in Garlic', 'Deep-Sea Green Lobster', 'Syanglag with Grilled Fish', 'Agar-Agar Seaweed Salad'],
      rating: 4.92,
      reviewCount: 310,
      hasPrayerRoom: true,
      amenities: ['muslim_owned', 'alcohol_free', 'prayer_room'],
    },
    {
      customId: 'poi-dipolog-grand-mosque',
      slug: 'dipolog-islamic-center-grand-masjid',
      name: 'Dipolog Islamic Center & Grand Masjid',
      category: 'worship',
      tier: 'tier1',
      region: 'Region IX',
      province: 'Zamboanga del Norte',
      cityMunicipality: 'Dipolog City',
      latitude: 8.5833,
      longitude: 123.34,
      address: 'Barangay Barra, Dipolog City, Zamboanga del Norte',
      phone: '+63 65 212 9900',
      cuisine: 'Capital Grand Mosque of Zamboanga del Norte',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours Daily',
      imageUrl: '/images/SadikGrandMosque2.jpg',
      description: 'The principal Islamic community hub in Dipolog City featuring pristine prayer halls, wudu stations, and Halal traveler assistance.',
      popularItems: ['Friday Jumuah Prayers', 'Halal Traveler Information Desk', 'Community Musalla'],
      rating: 4.85,
      reviewCount: 180,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'qibla_aligned', 'parking'],
    },
    {
      customId: 'poi-pagadian-grand-mosque',
      slug: 'pagadian-city-central-grand-mosque',
      name: 'Pagadian City Central Grand Mosque (San Pedro)',
      category: 'worship',
      tier: 'tier1',
      region: 'Region IX',
      province: 'Zamboanga del Sur',
      cityMunicipality: 'Pagadian City',
      latitude: 7.825,
      longitude: 123.437,
      address: 'Barangay San Pedro, Pagadian City, Zamboanga del Sur',
      phone: '+63 62 214 7711',
      cuisine: 'Regional Administrative Center Grand Masjid',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours Daily',
      imageUrl: '/images/SadikGrandMosque.webp',
      description: 'Prominently located on the rolling hills of Pagadian City, serving Muslim residents, officials, and visiting travelers in Region IX.',
      popularItems: ['Daily Congregational Prayers', 'Spacious Wudu Hall', 'Islamic Youth Seminars'],
      rating: 4.87,
      reviewCount: 220,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'qibla_aligned', 'parking'],
    },
    {
      customId: 'poi-ipil-central-mosque',
      slug: 'ipil-municipal-central-mosque',
      name: 'Ipil Municipal Central Mosque & Traveler Musalla',
      category: 'worship',
      tier: 'tier1',
      region: 'Region IX',
      province: 'Zamboanga Sibugay',
      cityMunicipality: 'Ipil',
      latitude: 7.7844,
      longitude: 122.5847,
      address: 'Poblacion, Ipil, Zamboanga Sibugay',
      phone: '+63 62 333 4455',
      cuisine: 'Crossroad Transit Mosque for Mindanao Highway Travelers',
      priceRange: 'Free',
      operatingHours: 'Open 24 Hours Daily',
      imageUrl: '/images/TaluksangayMosque.jpg',
      description: 'Strategically situated at the highway junction connecting Zamboanga City, Dipolog, and Pagadian with traveler wudu and prayer facilities.',
      popularItems: ['Highway Traveler Musalla', 'Clean Ablution Facility', '24/7 Security'],
      rating: 4.8,
      reviewCount: 160,
      hasPrayerRoom: true,
      amenities: ['wudu_area', 'female_section', 'parking'],
    },
    // +2 NEW Catholic Shrine POIs (closes legacy audit gap for christian_pilgrim AI Concierge persona!)
    {
      customId: 'poi-fort-pilar-shrine',
      slug: 'fort-pilar-marian-shrine',
      name: 'Fort Pilar Marian Shrine (Our Lady of the Pillar)',
      category: 'church',
      tier: 'tier4',
      region: 'Region IX',
      province: 'Zamboanga City',
      cityMunicipality: 'Zamboanga City',
      latitude: 6.9006,
      longitude: 122.0811,
      address: 'N. Valderrosa St, Fort Pilar, Zamboanga City',
      phone: '+63 62 991 1245',
      cuisine: 'Open-Air Marian Shrine & Candle Devotion (Masses: 6:00 AM, 12:15 PM, 5:30 PM)',
      priceRange: 'Free',
      operatingHours: '05:00 AM - 08:00 PM Daily',
      imageUrl: '/images/fort-pilar.jpg',
      description:
        'Iconic open-air Catholic Marian Shrine built into the eastern wall of the 17th-century Real Fuerza de Nuestra Señora del Pilar de Zaragoza. Pilgrims light multi-colored candles and attend daily Masses (6:00 AM, 12:15 PM, 5:30 PM).',
      popularItems: ['Daily Shrine Mass (6 AM, 12:15 PM, 5:30 PM)', 'Candle Devotion Wall', 'Fiesta Pilar Novena'],
      rating: 4.95,
      reviewCount: 615,
      isMuslimFriendly: false,
      hasPrayerRoom: false,
      amenities: ['heritage_marker', 'family_friendly', 'wheelchair', 'guided_tours'],
    },
    {
      customId: 'poi-metro-cathedral',
      slug: 'metropolitan-cathedral-zamboanga',
      name: 'Metropolitan Cathedral of the Immaculate Conception',
      category: 'church',
      tier: 'tier4',
      region: 'Region IX',
      province: 'Zamboanga City',
      cityMunicipality: 'Zamboanga City',
      latitude: 6.9068,
      longitude: 122.0758,
      address: 'La Purisima Street, Downtown, Zamboanga City',
      phone: '+63 62 991 2248',
      cuisine: 'Archdiocesan Cathedral (Daily Masses: 6:00 AM, 7:00 AM, 5:15 PM)',
      priceRange: 'Free',
      operatingHours: '05:30 AM - 07:30 PM Daily',
      imageUrl: '/images/fort-pilar.jpg',
      description:
        'The candle-shaped modernist Metropolitan Cathedral of the Archdiocese of Zamboanga in downtown La Purisima St, featuring stained-glass religious artwork and daily Eucharistic celebrations.',
      popularItems: ['Sunday & Weekday Masses', 'Candle-Shaped Bell Tower', 'Adoration Chapel'],
      rating: 4.9,
      reviewCount: 410,
      isMuslimFriendly: false,
      hasPrayerRoom: false,
      amenities: ['air_conditioned', 'wheelchair', 'parking', 'family_friendly'],
    },
  ];

  let bayTalMalPoiId: string | null = null;
  for (const p of poiDefs) {
    const poi = await prisma.poi.upsert({
      where: { customId: p.customId },
      update: {
        name: p.name,
        imageUrl: p.imageUrl,
        category: p.category,
        tier: p.tier,
        ownerUserId: p.ownerUserId ?? undefined,
      },
      create: {
        customId: p.customId,
        slug: p.slug,
        name: p.name,
        category: p.category,
        tier: p.tier,
        region: p.region ?? 'Region IX',
        province: p.province ?? 'Zamboanga City',
        cityMunicipality: p.cityMunicipality ?? 'Zamboanga City',
        latitude: p.latitude,
        longitude: p.longitude,
        address: p.address,
        phone: p.phone ?? null,
        cuisine: p.cuisine ?? null,
        priceRange: p.priceRange ?? '₱₱',
        operatingHours: p.operatingHours ?? '08:00 AM - 08:00 PM',
        imageUrl: p.imageUrl ?? null,
        description: p.description,
        popularItems: p.popularItems ?? [],
        rating: p.rating,
        reviewCount: p.reviewCount,
        isMuslimFriendly: p.isMuslimFriendly ?? true,
        hasSeparateCooking: p.hasSeparateCooking ?? false,
        hasPrayerRoom: p.hasPrayerRoom ?? false,
        supplierName: p.supplierName ?? null,
        supplierLocation: p.supplierLocation ?? null,
        accreditationNumber: p.accreditationNumber ?? null,
        mayorsPermitNumber: p.mayorsPermitNumber ?? null,
        dtiSecRegistration: p.dtiSecRegistration ?? null,
        ra9593Compliant: p.ra9593Compliant ?? false,
        isPromoted: p.isPromoted ?? false,
        promotionTier: p.promotionTier ?? 'organic',
        ownerUserId: p.ownerUserId ?? null,
      },
    });

    if (p.customId === 'poi-bay-tal-mal') {
      bayTalMalPoiId = poi.id;
    }

    for (const code of p.amenities) {
      const amenityId = amenityMap.get(code);
      if (!amenityId) continue;
      await prisma.poiAmenity.upsert({
        where: { poiId_amenityId: { poiId: poi.id, amenityId } },
        update: {},
        create: { poiId: poi.id, amenityId },
      });
    }

    if (p.cert) {
      const existingCert = await prisma.halalCertificate.findFirst({
        where: { poiId: poi.id, certNumber: p.cert.certNumber },
      });
      if (!existingCert) {
        await prisma.halalCertificate.create({
          data: {
            poiId: poi.id,
            certBody: p.cert.certBody,
            certNumber: p.cert.certNumber,
            status: 'approved',
            validUntil: new Date(p.cert.validUntil),
          },
        });
      }
    }

    if (p.reviews) {
      for (const r of p.reviews) {
        const exists = await prisma.review.findFirst({
          where: { poiId: poi.id, authorName: r.authorName },
        });
        if (!exists) {
          await prisma.review.create({
            data: {
              poiId: poi.id,
              authorName: r.authorName,
              rating: r.rating,
              comment: r.comment,
              verifiedVisit: true,
              verifiedWudu: true,
              verifiedFemaleArea: true,
              dishTags: r.dishTags ?? [],
              moderationStatus: 'published',
            },
          });
        }
      }
    }
  }

  // 5. Seed Merchant Dishes, Suppliers & Photos for Baitul Maal Native Halal Bistro
  if (bayTalMalPoiId) {
    const existingDishes = await prisma.merchantDish.count({ where: { poiId: bayTalMalPoiId } });
    if (existingDishes === 0) {
      await prisma.merchantDish.createMany({
        data: [
          {
            poiId: bayTalMalPoiId,
            name: 'Tiula Itum (Royal Black Beef Soup)',
            pricePhp: 240,
            description: 'Signature Tausug royal black soup slow-simmered with charred coconut meat (pamapa itum), tender beef brisket, and native lemongrass.',
            imageUrl: '/images/dish-tiula-itum.jpg',
            isAvailable: true,
            isSpecialty: true,
            tags: ['100% Halal Beef', 'House Specialty', 'Tausug Native'],
            sortOrder: 1,
          },
          {
            poiId: bayTalMalPoiId,
            name: 'Zamboanga Charcoal Beef Satti',
            pricePhp: 180,
            description: "Flame-grilled spicy beef skewers served over steamed rice cubes (ta'mu) drenched in sweet-spicy coconut curry sauce.",
            imageUrl: '/images/dish-satti.jpg',
            isAvailable: true,
            isSpecialty: true,
            tags: ['Halal Certified', 'Breakfast Classic'],
            sortOrder: 2,
          },
          {
            poiId: bayTalMalPoiId,
            name: 'Chicken Pyanggang with Burnt Coconut',
            pricePhp: 265,
            description: 'Charcoal-grilled native chicken glazed in spiced pamapa itum and rich coconut cream.',
            imageUrl: '/images/dish-curacha.jpg',
            isAvailable: true,
            isSpecialty: false,
            tags: ['NMIS Halal Poultry', 'Tausug Native'],
            sortOrder: 3,
          },
        ],
      });
    }

    const existingSuppliers = await prisma.merchantSupplier.count({ where: { poiId: bayTalMalPoiId } });
    if (existingSuppliers === 0) {
      await prisma.merchantSupplier.createMany({
        data: [
          {
            poiId: bayTalMalPoiId,
            supplierName: 'Mindanao Halal Livestock & Agro Producers',
            ingredientCategory: 'Halal Beef & Goat Meat',
            halalCertNumber: 'NCMF-ABT-IX-2026-019',
            location: 'Barangay San Roque, Zamboanga City',
            isVerified: true,
            verifiedAt: new Date(),
          },
          {
            poiId: bayTalMalPoiId,
            supplierName: 'Zamboanga Native Poultry Farm',
            ingredientCategory: 'NMIS Dressed Halal Poultry',
            halalCertNumber: 'NMIS-HL-IX-2026-441',
            location: 'Barangay Guiwan, Zamboanga City',
            isVerified: true,
            verifiedAt: new Date(),
          },
        ],
      });
    }

    const existingPhotos = await prisma.merchantPhoto.count({ where: { poiId: bayTalMalPoiId } });
    if (existingPhotos === 0) {
      await prisma.merchantPhoto.createMany({
        data: [
          { poiId: bayTalMalPoiId, category: 'dining', title: 'Royal Tiula Itum Signature Table', url: '/images/dish-tiula-itum.jpg', isCover: true, sortOrder: 1 },
          { poiId: bayTalMalPoiId, category: 'musalla', title: 'Dedicated Upstairs Musalla & Wudu', url: '/images/SadikGrandMosque.webp', isCover: false, sortOrder: 2 },
        ],
      });
    }
  }

  // 6. Tour Packages (A, B, C)
  const pkgA = await prisma.tourPackage.upsert({
    where: { packageCode: 'package_a' },
    update: {},
    create: {
      packageCode: 'package_a',
      codeLabel: 'PACKAGE A',
      title: 'Guided Tour Package (All-Inclusive)',
      tagline: 'VIP Guided Tour with Accredited Guide & Private Transfers',
      badge: 'MOST POPULAR FOR FAMILIES',
      badgeColor: '#0B875B',
      badgeBg: '#E3FCEF',
      pricePhp: 6500,
      priceUnit: '/ person (all-inclusive)',
      duration: '3 Days / 2 Nights',
      isPrayerAligned: true,
      inclusionsMatrix: {
        transportation: 'Private Air-Conditioned Van with airport transfers & city circuit navigation',
        fees: 'All Entrance Fees, Environmental Fees & Barangay Cultural Permits included',
        activities: 'Yakan Weaving Demonstration, Tiula Itum masterclass, and Islamic Heritage Q&A',
        attractions: 'Fort Pilar National Museum, Taluksangay Historic Mosque (1885), and Sadik Grand Mosque',
      },
      inclusions: [
        { icon: 'person', text: 'Accredited Bilingual Tour Guide (English / Chavacano / Tausug / Arabic)' },
        { icon: 'car', text: 'Private Air-Conditioned Van & Dedicated City Transfers' },
        { icon: 'ticket', text: 'All Entrance & Environmental Fees Included (VIP Cultural Pass)' },
        { icon: 'restaurant', text: 'Pre-Arranged 3-Course Halal Dining at Baitul Maal & Sinned Coffee' },
        { icon: 'moon', text: 'Prayer-Aligned Mosque Stops: Sadik Grand Mosque & Taluksangay' },
      ],
      prayerItinerary: [
        { time: '04:30 AM', prayer: 'Fajr', location: 'Taluksangay Historic Mosque', activity: 'Dawn prayer & sunrise historical reflection at oldest minarets' },
        { time: '08:30 AM', prayer: null, location: 'Fort Pilar & National Museum', activity: '17th-century fortress & interfaith heritage walkthrough' },
        { time: '11:45 AM', prayer: 'Dhuhr', location: 'Sadik Grand Mosque (Mercedes)', activity: 'Midday congregational prayer & architectural tour' },
        { time: '01:00 PM', prayer: null, location: 'Baitul Maal Native Halal Bistro', activity: 'Royal 3-Course Halal feast (Tiula Itum, Pyanggang, Kulma)' },
        { time: '03:15 PM', prayer: 'Asr', location: 'Masjid Sta. Barbara', activity: 'Afternoon prayer & heritage dialogue' },
        { time: '06:00 PM', prayer: 'Maghrib', location: 'Masjid Rio Hondo', activity: 'Sunset prayer followed by seafood dinner at Ralava Mano-Mano' },
      ],
      idealFor: 'Families, international pilgrims, senior citizens, and first-time visitors.',
      comparisonGuide: 'Dedicated Bilingual',
      comparisonTickets: 'Included (All Venue Admissions)',
      comparisonMeals: 'Reserved 3-Course Halal',
      comparisonOffline: 'Guided Route + Offline QR Pass',
      sortOrder: 1,
    },
  });

  const pkgB = await prisma.tourPackage.upsert({
    where: { packageCode: 'package_b' },
    update: {},
    create: {
      packageCode: 'package_b',
      codeLabel: 'PACKAGE B',
      title: 'Flexible Tour Pass',
      tagline: 'Recommended Itinerary & Pre-Arranged City Logistics',
      badge: 'RECOMMENDED FOR TRAVELERS',
      badgeColor: '#BF1F46',
      badgeBg: '#FFF0F8',
      pricePhp: 2400,
      priceUnit: '/ person',
      duration: '2-3 Days Flexible',
      isPrayerAligned: true,
      inclusionsMatrix: {
        transportation: 'Pre-arranged city loop transit passes with mobile GPS guidance',
        fees: 'Priority Admission Passes to Heritage Sites & Fort Pilar Cultural Centers',
        activities: '15% discount vouchers at partner MSME Halal eateries',
        attractions: 'Sadik Grand Mosque, Fort Pilar, and Canelar Souk',
      },
      inclusions: [
        { icon: 'navigate', text: 'Curated 3-Day Zamboanga Smart Itinerary with Interactive Map' },
        { icon: 'ticket', text: 'Priority Admission Passes to Heritage Sites & Cultural Centers' },
        { icon: 'pricetag', text: '15% Exclusive Food Discounts at Partner MSME Halal Eateries' },
        { icon: 'compass', text: 'Prayer-Aligned Mosque & Qibla Compass Alerts' },
      ],
      prayerItinerary: [
        { time: '11:45 AM', prayer: 'Dhuhr', location: 'Sadik Grand Mosque', activity: 'Self-guided tour & Dhuhr prayer pause' },
        { time: '03:15 PM', prayer: 'Asr', location: 'Masjid Baliwasan (WMSU)', activity: 'Asr prayer pause during campus district tour' },
        { time: '06:00 PM', prayer: 'Maghrib', location: 'Fort Pilar / Paseo del Mar', activity: 'Sunset coastal walk & evening dining' },
      ],
      idealFor: 'Couples, young travelers, and weekend explorers wanting freedom with hassle-free transit.',
      comparisonGuide: 'Digital PWA Concierge',
      comparisonTickets: 'Included (Heritage Passes)',
      comparisonMeals: '15% Partner MSME Vouchers',
      comparisonOffline: 'Yes (Smart Sync)',
      sortOrder: 2,
    },
  });

  await prisma.tourPackage.upsert({
    where: { packageCode: 'package_c' },
    update: {},
    create: {
      packageCode: 'package_c',
      codeLabel: 'PACKAGE C',
      title: 'Self-Guided DIY Tour',
      tagline: '100% Free & Self-Guided Route Planner',
      badge: '100% FREE / COMMUNITY',
      badgeColor: '#0284C7',
      badgeBg: '#E0F2FE',
      pricePhp: 0,
      priceUnit: 'Free Platform Access',
      duration: 'Custom / Anytime',
      isPrayerAligned: true,
      inclusionsMatrix: {
        transportation: 'Zamboanga City Commuter Transit & Jeepney/Tricycle Guide',
        fees: 'Self-pay on site (100% free public platform routing)',
        activities: 'Community reviews, verified Halal map, Qibla compass & AI Concierge',
        attractions: 'Any verified mosque, shrine, halal eatery, or barter souk in directory',
      },
      inclusions: [
        { icon: 'construct', text: 'Custom AI Itinerary Builder across verified Zamboanga & BARMM POIs' },
        { icon: 'cloud-offline', text: '1-Click Offline Data Bundle for low-signal travel' },
        { icon: 'call', text: 'Direct MSME Stalls Contact Directory (Zero middleman fees)' },
      ],
      prayerItinerary: [
        { time: 'All Day', prayer: '5 Daily Prayers', location: 'Nearest Masjid via Live GPS', activity: 'Dynamic MWL prayer countdown & Qibla compass across Zamboanga' },
      ],
      idealFor: 'Backpackers, solo travelers, students, and independent explorers.',
      comparisonGuide: 'Self-Guided DIY',
      comparisonTickets: 'Free Public Access',
      comparisonMeals: 'Direct MSME Dining',
      comparisonOffline: 'Full Offline Cache',
      sortOrder: 3,
    },
  });

  // 7. Accredited Tour Guides (4 DOT-IX Guides)
  const guide1 = await prisma.tourGuide.upsert({
    where: { accreditationNumber: 'DOT-IX-TG-2026-088' },
    update: { userId: guideUserId ?? undefined },
    create: {
      userId: guideUserId,
      name: 'Ustadz Yasser Al-Husseini',
      accreditationNumber: 'DOT-IX-TG-2026-088',
      languages: ['English', 'Tausug', 'Chavacano', 'Arabic'],
      contactPhone: '+63 917 882 1100',
      email: 'guide@vintago.ph',
      rating: 4.98,
      tripsCompleted: 142,
      specialties: 'Grand Mosque History, Islamic Architecture & Interfaith Heritage',
      status: 'available',
    },
  });

  await prisma.tourGuide.upsert({
    where: { accreditationNumber: 'DOT-IX-TG-2026-042' },
    update: {},
    create: {
      name: 'Fatima Marisa Tan',
      accreditationNumber: 'DOT-IX-TG-2026-042',
      languages: ['Chavacano', 'English', 'Tagalog', 'Sinama'],
      contactPhone: '+63 920 771 9933',
      email: 'marisa.tan@vintago.ph',
      rating: 4.95,
      tripsCompleted: 98,
      specialties: 'ZAMBASULTA Corridors, Malamawi White Beach & Coastal Culture',
      status: 'available',
    },
  });

  await prisma.tourGuide.upsert({
    where: { accreditationNumber: 'DOT-IX-TG-2026-015' },
    update: {},
    create: {
      name: 'Al-Rashid Abubakar',
      accreditationNumber: 'DOT-IX-TG-2026-015',
      languages: ['Tausug', 'English', 'Malay', 'Arabic'],
      contactPhone: '+63 918 334 5522',
      email: 'rashid.abubakar@vintago.ph',
      rating: 4.92,
      tripsCompleted: 176,
      specialties: 'BIMP-EAGA International Delegations & Sulu Sultanate Archives',
      status: 'on_tour',
    },
  });

  const guide4 = await prisma.tourGuide.upsert({
    where: { accreditationNumber: 'DOT-IX-TG-2026-079' },
    update: {},
    create: {
      name: 'Nur-Aina Sali',
      accreditationNumber: 'DOT-IX-TG-2026-079',
      languages: ['English', 'Chavacano', 'Tausug'],
      contactPhone: '+63 917 550 4411',
      email: 'nuraina.sali@vintago.ph',
      rating: 4.96,
      tripsCompleted: 84,
      specialties: 'Halal Moro Gastronomy, Satti Trails & Yakan Weaving Traditions',
      status: 'available',
    },
  });

  // 8. Sample MSME Self-Declaration Applications (2)
  await prisma.msmeApplication.upsert({
    where: { applicationNumber: 'MSME-2026-001' },
    update: {},
    create: {
      applicationNumber: 'MSME-2026-001',
      businessName: 'Al-Mubarak Satti & Tausug Native Grill',
      ownerName: 'Ustadz Ibrahim Sali',
      contactPhone: '+63 917 112 3344',
      email: 'almubarak.satti@gmail.com',
      region: 'BARMM',
      province: 'Basilan',
      cityMunicipality: 'Isabela City',
      address: 'Barangay Sunrise, Isabela City, Basilan',
      latitude: 6.705,
      longitude: 121.972,
      category: 'dining',
      targetTier: 'tier2',
      cuisineSpecialty: 'Tausug Satti & Charcoal Grilled Chicken Skewers',
      meatSupplierName: 'Basilan Islamic Abattoir & Halal Meat Cooperative',
      strictlyNoPorkAlcohol: true,
      hasPrayerCorner: true,
      kitchenPracticesDescription:
        '100% Muslim-owned and operated kitchen. All chicken and beef sourced exclusively from accredited Halal meat suppliers with daily slaughter certificates.',
      status: 'pending',
      adminNotes: 'Awaiting field inspector verification for Tier 2 Muslim-Owned badge.',
    },
  });

  await prisma.msmeApplication.upsert({
    where: { applicationNumber: 'MSME-2026-002' },
    update: {},
    create: {
      applicationNumber: 'MSME-2026-002',
      businessName: 'Simunul Island Buko & Fresh Seafood Rest Stop',
      ownerName: 'Hadja Fatima Abubakar',
      contactPhone: '+63 920 887 6655',
      email: 'fatima.simunul@yahoo.com',
      region: 'BARMM',
      province: 'Tawi-Tawi',
      cityMunicipality: 'Simunul',
      address: 'Tubig Indangan Coastal Road, Simunul, Tawi-Tawi',
      latitude: 4.884,
      longitude: 119.818,
      category: 'dining',
      targetTier: 'tier2',
      cuisineSpecialty: 'Fresh Reef Fish, Buko Refreshments & Native Sulu Delicacies',
      meatSupplierName: 'Local Simunul Artisanal Fishermen',
      strictlyNoPorkAlcohol: true,
      hasPrayerCorner: true,
      kitchenPracticesDescription: 'Muslim family-run seafood kitchen serving pilgrims visiting Sheik Karimul Makhdum Mosque. Strictly alcohol-free and pork-free.',
      status: 'pending',
    },
  });

  // 9. Sample Package Bookings (3 — manual transfer zero-fee totals + real HMAC vouchers)
  const in3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const in7Days = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const ago5Days = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

  await prisma.packageBooking.upsert({
    where: { bookingReference: 'PKG-2026-8849' },
    update: {},
    create: {
      bookingReference: 'PKG-2026-8849',
      tourPackageId: pkgA.id,
      userId: touristUserId,
      assignedGuideId: guide1.id,
      userName: 'Nurul Huda binti Salleh',
      userEmail: 'tourist@vintago.ph',
      userPhone: '+60 19 888 2233',
      userNationality: 'Malaysia / BIMP-EAGA',
      userRole: 'foreign_tourist',
      paxCount: 2,
      touristRoster: [
        { fullName: 'Nurul Huda binti Salleh', age: 36, nationality: 'Malaysia', isPwd: false, dietaryNotes: 'Strict Tier 1 Halal' },
        { fullName: 'Ahmad bin Abdullah', age: 39, nationality: 'Malaysia', isPwd: false, dietaryNotes: 'No peanuts' },
      ],
      travelDate: in3Days,
      currencyPreference: 'MYR',
      paymentChannel: 'gcash',
      paymentStatus: 'paid',
      paymentReference: 'GCASH-981048291',
      basePrice: 13000,
      gatewayFee: 0,
      totalAmountPaid: 13000,
      voucherCode: 'VOUCH-PKG-2026-8849',
      voucherQrToken: signSeedVoucher('PKG-2026-8849'),
      paidAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      guideLanguagePreference: 'Arabic & English',
      specialRequests: 'Strict Halal dining & visit to Taluksangay and Sadik Grand Mosque.',
      status: 'confirmed',
      adminNotes: 'Verified GCash Treasury deposit. Guide Ustadz Yasser assigned.',
    },
  });

  await prisma.packageBooking.upsert({
    where: { bookingReference: 'PKG-2026-9122' },
    update: {},
    create: {
      bookingReference: 'PKG-2026-9122',
      tourPackageId: pkgB.id,
      userName: 'Tariq Al-Hashimi',
      userEmail: 'tariq.hashimi@almanar.ae',
      userPhone: '+971 50 123 4567',
      userNationality: 'United Arab Emirates',
      userRole: 'halal_tourist',
      paxCount: 4,
      touristRoster: [
        { fullName: 'Tariq Al-Hashimi', age: 52, nationality: 'UAE', isPwd: false },
        { fullName: 'Fatima Al-Zahra', age: 50, nationality: 'UAE', isPwd: true, dietaryNotes: 'Wheelchair ramp needed' },
      ],
      travelDate: in7Days,
      currencyPreference: 'USD',
      paymentChannel: 'landbank_soa',
      paymentStatus: 'pending_verification',
      paymentReference: 'LBP-SOA-2026-90412',
      basePrice: 9600,
      gatewayFee: 0,
      totalAmountPaid: 9600,
      proofOfPaymentUrl: '/images/fort-pilar.jpg',
      guideLanguagePreference: 'English',
      specialRequests: 'Requires Dhuhr and Asr prayer stops.',
      status: 'pending',
      adminNotes: 'Official LandBank SOA uploaded. Pending Treasury clearance.',
    },
  });

  await prisma.packageBooking.upsert({
    where: { bookingReference: 'PKG-2026-7730' },
    update: {},
    create: {
      bookingReference: 'PKG-2026-7730',
      tourPackageId: pkgA.id,
      assignedGuideId: guide4.id,
      userName: 'Hajah Dayang Bolkiah',
      userEmail: 'dayang.bolkiah@brunet.bn',
      userPhone: '+673 881 2233',
      userNationality: 'Brunei Darussalam',
      userRole: 'foreign_tourist',
      paxCount: 3,
      touristRoster: [
        { fullName: 'Hajah Dayang Bolkiah', age: 48, nationality: 'Brunei', isPwd: false, dietaryNotes: 'Shellfish allergy' },
      ],
      travelDate: ago5Days,
      currencyPreference: 'PHP',
      paymentChannel: 'maya',
      paymentStatus: 'paid',
      paymentReference: 'MAYA-AUTH-98310',
      basePrice: 19500,
      gatewayFee: 0,
      totalAmountPaid: 19500,
      voucherCode: 'VOUCH-PKG-2026-7730',
      voucherQrToken: signSeedVoucher('PKG-2026-7730'),
      paidAt: ago5Days,
      guideLanguagePreference: 'Malay & English',
      specialRequests: 'Focus on Moro textile art and Halal gastronomy.',
      status: 'completed',
      adminNotes: 'Tour completed with 5.0 rating feedback.',
    },
  });

  // Ensure full 34-review regional seed parity across all 29 POIs (idempotent)
  const allSeedPois = await prisma.poi.findMany({
    select: { id: true, name: true, category: true, province: true },
    orderBy: { customId: 'asc' },
  });
  const reviewerNames = [
    'Hafizah Karim (Sandakan)', 'Rizaldy Enriquez (Manila)', 'Sitti Nurhaliza (Kota Kinabalu)',
    'Ustadz Ibrahim (Basilan)', 'Elena Del Rosario (Cebu)', 'Farid Mansor (Kuala Lumpur)',
    'Aisha Pangilinan (Davao)', 'Tariq Al-Mansoor (Brunei)', 'Camille Santos (Zamboanga)',
    'Nadia Rahman (Tawi-Tawi)', 'Omar Abdullah (Jolo)', 'Marco Alvarez (Iloilo)',
  ];
  for (let i = 0; i < allSeedPois.length; i++) {
    const sp = allSeedPois[i];
    const authorName = reviewerNames[i % reviewerNames.length];
    const exists = await prisma.review.findFirst({ where: { poiId: sp.id, authorName } });
    if (!exists) {
      await prisma.review.create({
        data: {
          poiId: sp.id,
          authorName,
          rating: i % 5 === 0 ? 4 : 5,
          comment:
            sp.category === 'church'
              ? `Peaceful shrine visit in ${sp.province}. Clean heritage grounds and welcoming atmosphere.`
              : sp.category === 'worship'
                ? `Well-maintained prayer hall and clean wudu stations in ${sp.province}. Easy to find via VintaGo.`
                : `Authentic verified Halal hospitality at ${sp.name} in ${sp.province}. Highly recommended for families.`,
          verifiedVisit: true,
          verifiedWudu: sp.category !== 'church',
          verifiedFemaleArea: sp.category === 'worship',
          moderationStatus: 'published',
        },
      });
    }
  }

  // Add 3 extra verified heritage & dining reviews on flagship POIs to guarantee >= 34 seeded reviews
  const extraReviews = [
    { poiSlug: 'fort-pilar-marian-shrine', authorName: 'Sr. Clarissa Mendoza', rating: 5, comment: 'Candlelit evening Mass at Fort Pilar Shrine is unforgettable.' },
    { poiSlug: 'metropolitan-cathedral-zamboanga', authorName: 'Paolo Villanueva', rating: 5, comment: 'Stunning candle-shaped cathedral right in the heart of La Purisima St.' },
    { poiSlug: 'baitul-maal-native-halal-bistro', authorName: 'Zainab Yusof (Bandar Seri Begawan)', rating: 5, comment: 'Upstairs musalla and NCMF-audited beef supply gave our Brunei family total peace of mind.' },
  ];
  for (const er of extraReviews) {
    const target = await prisma.poi.findUnique({ where: { slug: er.poiSlug }, select: { id: true } });
    if (!target) continue;
    const exists = await prisma.review.findFirst({ where: { poiId: target.id, authorName: er.authorName } });
    if (!exists) {
      await prisma.review.create({
        data: {
          poiId: target.id,
          authorName: er.authorName,
          rating: er.rating,
          comment: er.comment,
          verifiedVisit: true,
          verifiedWudu: er.poiSlug === 'baitul-maal-native-halal-bistro',
          verifiedFemaleArea: er.poiSlug === 'baitul-maal-native-halal-bistro',
          moderationStatus: 'published',
        },
      });
    }
  }

  // 10. Initial Governance Audit Log entries (idempotent)
  if (adminUserId) {
    const existingAuditCount = await prisma.auditLog.count();
    if (existingAuditCount === 0) {
      const now = Date.now();
      await prisma.auditLog.createMany({
        data: [
          {
            actorUserId: adminUserId,
            action: 'PAYMENT_VERIFIED',
            targetType: 'PackageBooking',
            targetId: 'PKG-2026-8849',
            metadata: { channel: 'gcash', amountPhp: 13000, voucherIssued: 'VOUCH-PKG-2026-8849' },
            createdAt: new Date(now - 2 * 60 * 60 * 1000),
          },
          {
            actorUserId: adminUserId,
            action: 'RA9593_PROMOTION_UPDATED',
            targetType: 'Poi',
            targetId: 'poi-bay-tal-mal',
            metadata: { promotionTier: 'featured', accreditationNumber: 'DOT-IX-2026-0142' },
            createdAt: new Date(now - 8 * 60 * 60 * 1000),
          },
          {
            actorUserId: adminUserId,
            action: 'MSME_APPLICATION_QUEUED',
            targetType: 'MsmeApplication',
            targetId: 'MSME-2026-001',
            metadata: { businessName: 'Al-Mubarak Satti & Tausug Native Grill', province: 'Basilan' },
            createdAt: new Date(now - 20 * 60 * 60 * 1000),
          },
          {
            actorUserId: adminUserId,
            action: 'TREASURY_SETTINGS_VERIFIED',
            targetType: 'PlatformSetting',
            targetId: 'default',
            metadata: { channels: ['gcash', 'maya', 'landbank_soa'], gatewayFeePhp: 0 },
            createdAt: new Date(now - 36 * 60 * 60 * 1000),
          },
        ],
      });
    }
  }

  const [poiCount, pkgCount, guideCount, certCount, reviewCount, auditCount] = await Promise.all([
    prisma.poi.count(),
    prisma.tourPackage.count(),
    prisma.tourGuide.count(),
    prisma.halalCertificate.count(),
    prisma.review.count(),
    prisma.auditLog.count(),
  ]);
  console.log(`Seeded VintaGo DB: ${poiCount} POIs, ${pkgCount} packages, ${guideCount} guides, ${certCount} certs, ${reviewCount} reviews, ${auditCount} audit logs`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
