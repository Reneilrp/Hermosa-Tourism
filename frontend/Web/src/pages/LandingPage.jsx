import React, { useState, useMemo } from 'react';
import ScrollShowcase from '../components/ScrollShowcase';
import FloatingBotWidget from '../components/FloatingBotWidget';
import { submitPackageBooking } from '../services/api';
import {
  Compass,
  MapPin,
  Moon,
  Utensils,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Phone,
  Sparkles,
  Sun,
  X,
  Star,
  Briefcase,
  Search,
  Smartphone,
  Navigation,
  Users,
  Check,
  Download,
  ExternalLink,
  Award,
  Building2,
  Lock,
} from 'lucide-react';

const ANDROID_APK_ENV_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ANDROID_APK_URL?.trim()) || '';
const ANDROID_APK_LOCAL_PATH = '/vintago.apk';
const EXPO_EAS_BUILDS_URL = 'https://expo.dev/accounts/pheinz/projects/hermosa-tourism/builds';

export default function LandingPage({
  pois = [],
  packages = [],
  onOpenAdmin,
  onOpenMsme,
  theme = 'light',
  onToggleTheme,
}) {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Booking Modal State
  const [selectedBookingPkg, setSelectedBookingPkg] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    name: '',
    email: '',
    phone: '',
    pax: 2,
    date: '',
    notes: '',
    is_pwd: false,
  });
  const [bookingSuccess, setBookingSuccess] = useState(null);
  const [bookingError, setBookingError] = useState('');
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);

  // Android APK download state
  const [apkChecking, setApkChecking] = useState(false);
  const [apkNotice, setApkNotice] = useState('');

  const filteredPois = useMemo(() => {
    return pois
      .filter((p) => {
        const matchesCategory =
          activeCategoryFilter === 'all' || p.category === activeCategoryFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          (p.name && p.name.toLowerCase().includes(q)) ||
          (p.cuisine && p.cuisine.toLowerCase().includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q));
        return matchesCategory && matchesSearch;
      })
      .slice(0, 5);
  }, [pois, activeCategoryFilter, searchQuery]);

  const displayPackages = useMemo(() => {
    if (packages.length > 0) return packages;
    return [
      {
        package_code: 'package_a',
        code_label: 'PACKAGE A',
        title: 'Guided Heritage Expedition (All-Inclusive)',
        tagline: 'Accredited Bilingual Guide & Private Transfers',
        badge: 'PRAYER-ALIGNED',
        price_php: 6500,
        price_unit: '/ person',
        duration: '3 Days / 2 Nights',
        is_prayer_aligned: true,
        inclusions: [
          'Accredited Bilingual Guide (English / Chavacano / Tausug / Arabic)',
          'Private Air-Conditioned Van with Airport Transfers',
          'All Entrance & Cultural Permits (Fort Pilar, Taluksangay, Sadik)',
          'Pre-Arranged Halal Dining at Baitul Maal & Sinned Coffee',
          'Travel Insurance & Local Coordination',
        ],
        ideal_for: 'Families, international pilgrims, and first-time visitors.',
      },
      {
        package_code: 'package_b',
        code_label: 'PACKAGE B',
        title: 'Flexible City & Mosque Pass',
        tagline: 'Recommended Itinerary & City Loop Logistics',
        badge: 'MOST POPULAR',
        price_php: 2400,
        price_unit: '/ person',
        duration: '2–3 Days Flexible',
        is_prayer_aligned: true,
        inclusions: [
          'Curated 3-Day Smart Itinerary with Turn-by-Turn GPS',
          'Priority Admission Passes to Heritage Centers',
          '15% Food Vouchers at Partner Halal Eateries',
          'Digital Audio Guide at Historic Landmarks',
          '5 Daily Prayer & Qibla Schedule Alerts',
        ],
        ideal_for: 'Couples and weekend explorers wanting flexible pacing.',
      },
      {
        package_code: 'package_c',
        code_label: 'PACKAGE C',
        title: 'Self-Guided Explorer (DIY)',
        tagline: '100% Free Offline Directory & Route Planner',
        badge: 'FREE ACCESS',
        price_php: 0,
        price_unit: 'Free Platform',
        duration: 'Anytime',
        is_prayer_aligned: false,
        inclusions: [
          'Interactive Map with Mosques, Halal Cafes & Heritage Sites',
          '1-Click Offline Data Bundle for Zero-Connectivity Travel',
          'Astronomical Qibla Compass & Zamboanga Prayer Times',
          'Gemini AI Day-Planner & Community Reviews',
        ],
        ideal_for: 'Solo travelers, backpackers, and budget explorers.',
      },
    ];
  }, [packages]);

  // Keep VintaGo's 5 landmarks using local public/ assets
  const showcaseLandmarks = useMemo(
    () => [
      {
        id: 'sadik-grand-mosque',
        name: 'Sadik Grand Mosque (Mercedes)',
        category: 'worship',
        tag: 'Largest Grand Mosque in Zamboanga City',
        subtitle: 'Golden-Green Central Domes & Multi-Tiered Prayer Halls',
        description:
          'Standing proudly along MCLL Highway in Barangay Mercedes, Sadik Grand Mosque welcomes thousands of worshippers with dedicated female mezzanines, air-cooled halls, and grand wudu stations.',
        image: '/SadikGrandMosque.webp',
        badge: 'Verified Mosque',
        stats: [
          { label: 'Qibla Bearing', value: '291° WNW' },
          { label: 'Ablution Area', value: 'Running Wudu' },
          { label: 'Women’s Musalla', value: 'Mezzanine' },
          { label: 'Coordinates', value: '6.9580° N, 122.1400° E' },
        ],
      },
      {
        id: 'taluksangay-mosque',
        name: 'Taluksangay Historic Mosque (1885)',
        category: 'worship',
        tag: 'Oldest Mosque in Western Mindanao',
        subtitle: 'Over 140 Years of Coastal Islamic Heritage',
        description:
          'Founded in 1885 by Hadji Abdullah Maas Nuno, this emerald-domed landmark sits beside peaceful coastal mangroves and remains a timeless hub of Mindanao Islamic scholarship.',
        image: '/TaluksangayMosque.jpg',
        badge: 'NHCP Heritage Site',
        stats: [
          { label: 'Established', value: '1885 (140+ yrs)' },
          { label: 'Setting', value: 'Coastal Village' },
          { label: 'Ablution', value: 'Wudu Facilities' },
          { label: 'Coordinates', value: '6.9555° N, 122.1795° E' },
        ],
      },
      {
        id: 'bay-tal-mal',
        name: 'Baitul Maal Native Halal Bistro',
        category: 'dining',
        tag: 'NCMF Certified Tausug Culinary Jewel',
        subtitle: 'Royal Tiula Itum, Beef Kulma & Chicken Pyanggang',
        description:
          'Savor slow-simmered Tausug dishes crafted with certified Halal ingredients, complete with on-site customer musalla and clean wudu facilities in downtown Zamboanga.',
        image: '/dish-tiula-itum.jpg',
        badge: 'Tier 1 Certified Halal',
        stats: [
          { label: 'Signature Dish', value: 'Tiula Itum' },
          { label: 'Certification', value: 'NCMF Audited' },
          { label: 'Amenities', value: 'Musalla & Wudu' },
          { label: 'Coordinates', value: '6.9150° N, 122.0735° E' },
        ],
      },
      {
        id: 'fort-pilar',
        name: 'Fort Pilar & National Museum',
        category: 'cultural',
        tag: 'National Cultural Treasure (1635)',
        subtitle: 'Mindanao Islamic Arts, Vinta Boats & Yakan Textiles',
        description:
          'A 17th-century coral-stone fortress housing National Museum galleries celebrating Sama-Bajau maritime culture, Yakan weaving, and Zamboanga’s living heritage.',
        image: '/fort-pilar.jpg',
        badge: 'Cultural Treasure',
        stats: [
          { label: 'Age', value: '1635 (390+ yrs)' },
          { label: 'Museum', value: 'National Museum' },
          { label: 'Amenities', value: 'Prayer Space' },
          { label: 'Coordinates', value: '6.9030° N, 122.0815° E' },
        ],
      },
      {
        id: 'santa-cruz-island',
        name: 'Great Santa Cruz Island Pink Sand Beach',
        category: 'cultural',
        tag: 'National Geographic Top Beach',
        subtitle: 'Coralline Pink Sand & Sama-Bajau Lagoon Sanctuary',
        description:
          'Just a 15-minute vinta or motorized boat ride from Paseo del Mar, Santa Cruz Island glows with crushed red organ-pipe coral sand, protected mangrove lagoons, and eco-tourism pavilions.',
        image: '/SadikGrandMosque2.jpg',
        badge: 'Eco-Tourism Protected',
        stats: [
          { label: 'Crossing Time', value: '15 Min Boat' },
          { label: 'Sand Type', value: 'Coralline Pink' },
          { label: 'Departure', value: 'Paseo del Mar' },
          { label: 'Coordinates', value: '6.8712° N, 122.0598° E' },
        ],
      },
    ],
    []
  );

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBookingPkg) return;
    setIsBookingSubmitting(true);
    setBookingError('');
    try {
      const res = await submitPackageBooking({
        package_code: selectedBookingPkg.package_code || selectedBookingPkg.id,
        traveler_name: bookingForm.name,
        traveler_email: bookingForm.email,
        traveler_phone: bookingForm.phone,
        pax_count: bookingForm.pax,
        travel_date: bookingForm.date,
        special_requests: bookingForm.notes,
        is_pwd: bookingForm.is_pwd,
      });
      if (res?.success === false) {
        setBookingError(res.message || 'Unable to confirm reservation. Please check your details.');
        return;
      }
      setBookingSuccess(res?.data?.booking_reference || 'VNT-2026-8849');
    } catch {
      setBookingError('Network error while submitting reservation. Please try again.');
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  const closeBookingModal = () => {
    setSelectedBookingPkg(null);
    setBookingSuccess(null);
    setBookingError('');
    setBookingForm({ name: '', email: '', phone: '', pax: 2, date: '', notes: '', is_pwd: false });
  };

  const triggerApkDownload = (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'VintaGo-v1.0.0.apk');
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDownloadApk = async () => {
    if (apkChecking) return;
    setApkNotice('');

    if (ANDROID_APK_ENV_URL) {
      triggerApkDownload(ANDROID_APK_ENV_URL);
      return;
    }

    setApkChecking(true);
    try {
      const res = await fetch(ANDROID_APK_LOCAL_PATH, { method: 'HEAD' });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && !contentType.includes('text/html')) {
        triggerApkDownload(ANDROID_APK_LOCAL_PATH);
        return;
      }
      setApkNotice(
        'No Android APK binary is placed at public/vintago.apk yet. Build an internal APK with `eas build -p android --profile preview` inside frontend/Mobile or place your .apk file at frontend/Web/public/vintago.apk.'
      );
    } catch {
      setApkNotice(
        'Unable to verify local public/vintago.apk. You can download your preview APK directly from the Expo EAS Builds dashboard.'
      );
    } finally {
      setApkChecking(false);
    }
  };

  const tierLabel = (tier) => {
    if (tier === 'tier1') return { text: 'Certified Halal', cls: 'bg-[#E3FCEF] text-[#0B875B] border-[#0B875B]/30' };
    if (tier === 'tier2') return { text: 'Muslim-Owned', cls: 'bg-[#EBFBEE] text-[#2B8A3E] border-[#2B8A3E]/30' };
    if (tier === 'tier3') return { text: 'Muslim-Friendly', cls: 'bg-[#FFF0F8] text-[#BF1F46] border-[#BF1F46]/30' };
    return { text: 'Plant / Seafood', cls: 'bg-sky-50 text-sky-800 border-sky-200' };
  };

  return (
    <div className="min-h-screen bg-[#FFF0F8] dark:bg-[#191124] text-[#433458] dark:text-[#FFF0F8] font-sans transition-colors duration-200">
      {/* 1. VINTAGO NAVBAR + 4PX GRADIENT RIBBON */}
      <header className="sticky top-0 z-50 w-full bg-[#FFF0F8]/95 dark:bg-[#191124]/95 backdrop-blur-md border-b border-[#FFDEF6] dark:border-[#433458]">
        <div className="h-1 w-full bg-gradient-to-r from-[#BF1F46] via-[#FECB00] to-[#69EBFE]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 shrink-0 no-underline">
            <div className="w-9 h-9 rounded-xl bg-[#433458] dark:bg-[#BF1F46] flex items-center justify-center text-[#FECB00]">
              <Compass className="w-5 h-5" />
            </div>
            <div className="font-serif text-xl font-bold tracking-tight text-[#433458] dark:text-[#FFF0F8]">
              Vinta<span className="text-[#BF1F46] dark:text-[#FECB00]">Go</span>
            </div>
          </a>

          <nav
            className="hidden md:flex items-center gap-6 text-xs font-bold uppercase tracking-wider text-[#6B5B82] dark:text-slate-300"
            aria-label="Primary navigation"
          >
            <button onClick={() => scrollTo('places')} className="hover:text-[#BF1F46] dark:hover:text-[#FECB00] transition-colors cursor-pointer">
              Places & Mosques
            </button>
            <button onClick={() => scrollTo('dining')} className="hover:text-[#BF1F46] dark:hover:text-[#FECB00] transition-colors cursor-pointer">
              Halal Food
            </button>
            <button onClick={() => scrollTo('packages')} className="hover:text-[#BF1F46] dark:hover:text-[#FECB00] transition-colors cursor-pointer">
              Tour Packages
            </button>
            <button onClick={() => scrollTo('companion')} className="hover:text-[#BF1F46] dark:hover:text-[#FECB00] transition-colors cursor-pointer inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-[#0B875B] dark:text-[#34D399]" />
              Download APK
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {onToggleTheme && (
              <button
                onClick={onToggleTheme}
                className="w-11 h-11 rounded-xl border border-[#FFDEF6] dark:border-[#433458] bg-white dark:bg-[#231932] flex items-center justify-center text-[#433458] dark:text-[#FECB00] hover:bg-[#FFDEF6]/40 transition-colors cursor-pointer"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl min-h-[44px] border border-[#FFDEF6] dark:border-[#433458] bg-white dark:bg-[#231932] text-[#433458] dark:text-[#FFF0F8] hover:bg-[#FFDEF6]/40 text-xs font-bold transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[#BF1F46] dark:text-[#FECB00]" />
                <span>Officer Sign In</span>
              </button>
            )}
            <button
              onClick={() => scrollTo('packages')}
              className="bg-[#BF1F46] hover:bg-[#8E1632] text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl min-h-[44px] transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Book a Tour</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 2. 2-COLUMN SPLIT HERO */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFDEF6]/70 dark:bg-[#231932] border border-[#FFDEF6] dark:border-[#433458] text-[11px] font-extrabold uppercase tracking-wider text-[#433458] dark:text-[#FECB00]">
                <MapPin className="w-3.5 h-3.5 text-[#BF1F46] dark:text-[#FECB00]" />
                Asia&apos;s Latin City • Ciudad Hermosa • Zamboanga
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#433458] dark:text-[#FFF0F8]">
                Where the Coral Sea Meets the Minarets.
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-[#6B5B82] dark:text-slate-300 leading-relaxed max-w-xl">
                <span className="italic font-semibold text-[#BF1F46] dark:text-[#FECB00]">
                  “Donde el Mar y la Fe se Encuentran — Orgullo de Zamboanga!”
                </span>{' '}
                Explore NCMF-certified Halal kitchens, historic mosques, and curated coastal trails.
              </p>

              {/* Inline Quick Discovery Bar */}
              <div className="bg-white dark:bg-[#231932] border border-[#FFDEF6] dark:border-[#433458] rounded-2xl p-2 flex flex-col sm:flex-row gap-2 shadow-sm max-w-2xl">
                <div className="flex-1 flex items-center gap-2.5 px-3 min-h-[44px]">
                  <Search className="w-4 h-4 text-[#8C7A9E] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Tiula Itum, Taluksangay, Fort Pilar..."
                    aria-label="Search Zamboanga places and Halal dining"
                    className="w-full bg-transparent text-sm text-[#433458] dark:text-white placeholder:text-[#8C7A9E] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <button
                    type="button"
                    onClick={() => scrollTo('places')}
                    className="flex-1 sm:flex-initial bg-[#433458] hover:bg-[#2D223B] dark:bg-[#BF1F46] dark:hover:bg-[#8E1632] text-white text-xs font-bold px-4 py-2.5 rounded-xl min-h-[44px] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Find Places
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadApk}
                    disabled={apkChecking}
                    aria-label="Download VintaGo Android APK"
                    className="flex-1 sm:flex-initial bg-[#BF1F46] hover:bg-[#8E1632] dark:bg-[#FFDEF6] dark:hover:bg-white dark:text-[#433458] disabled:opacity-60 text-white text-xs font-bold px-4 py-2.5 rounded-xl min-h-[44px] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{apkChecking ? 'Checking...' : 'Download APK'}</span>
                  </button>
                </div>
              </div>

              {/* 3-Item Tourist Highlights Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 max-w-xl">
                <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-[#231932]/80 border border-[#FFDEF6] dark:border-[#433458]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B5B82] dark:text-slate-300">
                    Verified Directory
                  </div>
                  <div className="mt-1 text-base font-extrabold text-[#433458] dark:text-white">
                    {pois.length > 0 ? `${pois.length} Tourist Spots` : '16+ Curated Stops'}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-[#231932]/80 border border-[#FFDEF6] dark:border-[#433458]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B5B82] dark:text-slate-300">
                    Qibla & Offline
                  </div>
                  <div className="mt-1 text-base font-extrabold text-[#0B875B] dark:text-[#34D399]">
                    291° WNW Ready
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-[#231932]/80 border border-[#FFDEF6] dark:border-[#433458]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B5B82] dark:text-slate-300">
                    24/7 Tourist Desk
                  </div>
                  <div className="mt-1 text-base font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
                    +63 62 991 2656
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Featured Destination Frame */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden border border-[#FFDEF6] dark:border-[#433458] bg-[#433458] aspect-[4/5] shadow-lg">
                <img
                  src="/TaluksangayMosque.jpg"
                  alt="Taluksangay Historic Mosque in Zamboanga City"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#2D223B]/90 via-transparent to-transparent" />
                <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F8]/95 text-[#433458] text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0B875B]" />
                  NHCP Heritage Landmark
                </div>
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FECB00]">
                    Featured Stop • Est. 1885
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-bold leading-snug">
                    Taluksangay Historic Mosque
                  </h2>
                  <p className="mt-1 text-xs text-[#FFDEF6]">
                    Coastal mangrove sanctuary &amp; the oldest mosque in Western Mindanao.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. STICKY LANDMARK CHAPTERS */}
        <ScrollShowcase
          landmarks={showcaseLandmarks}
          onViewRegistry={(cat) => {
            setActiveCategoryFilter(cat || 'all');
            scrollTo('places');
          }}
        />

        {/* 4. ASYMMETRIC BENTO: PLACES & MOSQUES */}
        <section id="places" className="py-16 sm:py-20 bg-[#FFDEF6]/35 dark:bg-[#231932]/50 border-y border-[#FFDEF6] dark:border-[#433458]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#BF1F46] dark:text-[#FECB00]">
                  Curated Tourist Directory
                </p>
                <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#433458] dark:text-white">
                  Places &amp; Mosques
                </h2>
                <p className="mt-2 text-sm text-[#6B5B82] dark:text-slate-300 max-w-xl">
                  Every listed venue includes verified Halal tier status, prayer room availability, and authentic local reviews.
                </p>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter places by category">
                {[
                  { id: 'all', label: 'All Places' },
                  { id: 'worship', label: 'Mosques' },
                  { id: 'church', label: 'Churches & Shrines' },
                  { id: 'dining', label: 'Halal Food' },
                  { id: 'cultural', label: 'Heritage' },
                  { id: 'market', label: 'Markets' },
                ].map((cat) => {
                  const active = activeCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategoryFilter(cat.id)}
                      className={`px-4 py-2 rounded-full text-xs font-bold min-h-[40px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#BF1F46] text-white border-[#BF1F46]'
                          : 'bg-white dark:bg-[#231932] text-[#433458] dark:text-slate-200 border-[#FFDEF6] dark:border-[#433458] hover:bg-[#FFF0F8]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredPois.length === 0 ? (
              <div className="bg-white dark:bg-[#231932] rounded-2xl border border-[#FFDEF6] dark:border-[#433458] p-10 text-center">
                <p className="text-sm font-bold text-[#433458] dark:text-white">
                  No matching spots found for &quot;{searchQuery}&quot;.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategoryFilter('all');
                  }}
                  className="mt-3 text-xs font-bold text-[#BF1F46] dark:text-[#FECB00] underline cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPois.map((poi, idx) => {
                  const badge = tierLabel(poi.tier);
                  const isHeroCard = idx === 0;
                  return (
                    <article
                      key={poi.id}
                      className={`bg-white dark:bg-[#231932] rounded-2xl border border-[#FFDEF6] dark:border-[#433458] overflow-hidden flex flex-col ${
                        isHeroCard ? 'lg:col-span-2 lg:row-span-1' : ''
                      }`}
                    >
                      <div className={`relative overflow-hidden bg-[#2D223B] ${isHeroCard ? 'h-64 sm:h-72' : 'h-48'}`}>
                        <img
                          src={poi.image}
                          alt={poi.name}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full border ${badge.cls}`}
                        >
                          {badge.text}
                        </span>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#433458] dark:text-white">
                              {poi.name}
                            </h3>
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#433458] dark:text-[#FECB00] shrink-0">
                              <Star className="w-3.5 h-3.5 fill-[#FECB00] text-[#FECB00]" />
                              {Number(poi.rating || 4.8).toFixed(1)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-[#BF1F46] dark:text-[#FECB00]">
                            {poi.cuisine || poi.category}
                          </p>
                          <p className="mt-2 text-xs text-[#6B5B82] dark:text-slate-300 line-clamp-2">
                            {poi.description || poi.address}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#FFDEF6] dark:border-[#433458] flex items-center justify-between text-xs text-[#6B5B82] dark:text-slate-300">
                          <span className="truncate pr-2">{poi.address}</span>
                          <span className="font-bold text-[#433458] dark:text-white shrink-0">
                            {poi.priceRange || 'Free'}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 5. HALAL FOOD & GASTRONOMY + MSME SELF-DECLARATION */}
        <section id="dining" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#BF1F46] dark:text-[#FECB00]">
              Tausug &amp; Zamboanga Gastronomy
            </p>
            <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#433458] dark:text-white">
              Popular Halal Food in Zamboanga
            </h2>
            <p className="mt-2 text-sm text-[#6B5B82] dark:text-slate-300">
              Signature heritage dishes cooked in NCMF-certified and Muslim-owned kitchens across downtown and coastal Zamboanga.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                dish: 'Royal Beef Tiula Itum',
                spot: 'Baitul Maal Native Halal Bistro',
                price: '₱240',
                badge: 'Tier 1 Certified',
                image: '/dish-tiula-itum.jpg',
                note: 'Black beef soup simmered with charred coconut & lemongrass.',
              },
              {
                dish: 'Morning Charcoal Satti',
                spot: 'Ymmij Traditional Satti Haus',
                price: '₱180',
                badge: 'Tier 2 Muslim-Owned',
                image: '/dish-satti.jpg',
                note: 'Grilled beef skewers & rice cubes in sweet-spicy red sauce.',
              },
              {
                dish: 'Kahawa Sug & Bangbang',
                spot: 'Sinned Highland Coffee Oasis',
                price: '₱150',
                badge: 'Tier 2 Muslim-Owned',
                image: '/dish-kahawa-sug.jpg',
                note: 'Authentic Sulu native robusta coffee paired with Tausug pastries.',
              },
              {
                dish: 'Curacha in Ralava Sauce',
                spot: 'Ralava Mano-Mano Grill',
                price: '₱450',
                badge: 'Tier 2 Muslim-Owned',
                image: '/dish-curacha.jpg',
                note: 'Zamboanga spanner crab simmered in rich Halal coconut-spice glaze.',
              },
            ].map((item) => (
              <div
                key={item.dish}
                className="bg-white dark:bg-[#231932] rounded-2xl border border-[#FFDEF6] dark:border-[#433458] overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FFDEF6]/40 dark:bg-[#191124]">
                    <img
                      src={item.image}
                      alt={item.dish}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FFF0F8]/95 text-[#0B875B] border border-[#0B875B]/25 shadow-xs">
                      {item.badge}
                    </span>
                    <span className="absolute bottom-3 right-3 font-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#433458]/90 text-[#FECB00] backdrop-blur-xs">
                      {item.price}
                    </span>
                  </div>

                  <div className="p-5 pb-3 space-y-1.5">
                    <h3 className="font-serif text-lg font-bold text-[#433458] dark:text-white leading-snug">
                      {item.dish}
                    </h3>
                    <p className="text-xs text-[#6B5B82] dark:text-slate-300 leading-relaxed">
                      {item.note}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#FFDEF6] dark:border-[#433458] flex items-center gap-1.5 text-xs font-bold text-[#433458] dark:text-[#FFF0F8]">
                  <Utensils className="w-3.5 h-3.5 text-[#BF1F46] dark:text-[#FECB00] shrink-0" />
                  <span className="truncate">{item.spot}</span>
                </div>
              </div>
            ))}
          </div>

          {/* MSME Self-Declaration Callout */}
          {onOpenMsme && (
            <div className="mt-10 rounded-3xl bg-[#433458] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-[#FECB00]/30">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#FECB00]">
                  <Building2 className="w-4 h-4" />
                  Zamboanga MSME &amp; Halal Establishment Registry
                </div>
                <h3 className="font-serif text-2xl font-bold">
                  Own a Halal Restaurant, Cafe, or Heritage Shop?
                </h3>
                <p className="text-xs sm:text-sm text-[#FFDEF6]">
                  Submit a free self-declaration application to be listed in the VintaGo tourist directory and verified by the City Tourism &amp; NCMF audit team.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMsme}
                className="bg-[#FECB00] hover:bg-[#E5B600] text-[#433458] font-extrabold text-xs sm:text-sm px-5 py-3 rounded-xl min-h-[48px] transition-colors cursor-pointer inline-flex items-center gap-2 shrink-0"
              >
                <Award className="w-4 h-4" />
                <span>Register MSME Establishment</span>
              </button>
            </div>
          )}
        </section>

        {/* 6. CURATED TOUR PACKAGES */}
        <section id="packages" className="py-16 sm:py-20 bg-[#FFDEF6]/35 dark:bg-[#231932]/50 border-y border-[#FFDEF6] dark:border-[#433458]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#BF1F46] dark:text-[#FECB00]">
                Tourist Passes &amp; Guided Circuits
              </p>
              <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#433458] dark:text-white">
                Tour Packages &amp; Passes
              </h2>
              <p className="mt-2 text-sm text-[#6B5B82] dark:text-slate-300">
                Choose between full-service guided tours, flexible city passes, or free offline self-guided exploration.
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {displayPackages.map((pkg, idx) => {
                const isFeatured = idx === 0;
                const priceDisplay =
                  Number(pkg.price_php) > 0
                    ? `₱${Number(pkg.price_php).toLocaleString()}`
                    : 'Free';
                return (
                  <div
                    key={pkg.package_code || pkg.id}
                    className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 border ${
                      isFeatured
                        ? 'bg-[#433458] text-white border-[#433458]'
                        : 'bg-white dark:bg-[#231932] text-[#433458] dark:text-white border-[#FFDEF6] dark:border-[#433458]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                            isFeatured
                              ? 'bg-[#FECB00] text-[#433458]'
                              : 'bg-[#FFF0F8] dark:bg-[#191124] text-[#433458] dark:text-[#FECB00]'
                          }`}
                        >
                          {pkg.code_label || 'PACKAGE'}
                        </span>
                        <span
                          className={`text-xs font-bold inline-flex items-center gap-1 ${
                            isFeatured ? 'text-[#FFDEF6]' : 'text-[#6B5B82] dark:text-slate-300'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {pkg.duration}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-serif text-2xl font-bold">{pkg.title}</h3>
                        <p
                          className={`mt-1 text-xs ${
                            isFeatured ? 'text-[#FFDEF6]' : 'text-[#6B5B82] dark:text-slate-300'
                          }`}
                        >
                          {pkg.tagline}
                        </p>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="font-serif text-3xl font-bold">{priceDisplay}</span>
                        <span
                          className={`text-xs ${
                            isFeatured ? 'text-[#FFDEF6]' : 'text-[#6B5B82] dark:text-slate-300'
                          }`}
                        >
                          {pkg.price_unit}
                        </span>
                      </div>

                      <ul className="space-y-2.5 pt-2 border-t border-current/15">
                        {(pkg.inclusions || []).slice(0, 5).map((inc, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs leading-relaxed">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isFeatured ? 'text-[#FECB00]' : 'text-[#0B875B] dark:text-[#34D399]'
                              }`}
                            />
                            <span>{typeof inc === 'string' ? inc : inc.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBookingPkg(pkg)}
                      className={`w-full py-3 rounded-xl font-bold text-sm min-h-[48px] transition-colors cursor-pointer inline-flex items-center justify-center gap-2 ${
                        isFeatured
                          ? 'bg-[#BF1F46] hover:bg-[#8E1632] text-white'
                          : 'bg-[#433458] hover:bg-[#2D223B] dark:bg-[#BF1F46] text-white'
                      }`}
                    >
                      <Briefcase className="w-4 h-4" />
                      <span>{Number(pkg.price_php) > 0 ? 'Reserve This Package' : 'Get Free Explorer Pass'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. MOBILE APP COMPANION & 24/7 TOURIST SAFETY */}
        <section id="companion" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-8 items-center bg-white dark:bg-[#231932] rounded-3xl border border-[#FFDEF6] dark:border-[#433458] p-6 sm:p-10">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#BF1F46] dark:text-[#FECB00]">
                <Smartphone className="w-4 h-4" />
                VintaGo Mobile Companion (Expo / Android)
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#433458] dark:text-white">
                Offline Maps, Qibla Compass &amp; Gemini AI in Your Pocket
              </h2>
              <p className="text-sm text-[#6B5B82] dark:text-slate-300 leading-relaxed">
                Designed for low-bandwidth island crossings and walking tours: download the full Zamboanga bundle once, locate Qibla offline at 291° WNW, and ask the Gemini AI Concierge anytime.
              </p>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-2xl bg-[#FFF0F8] dark:bg-[#191124] border border-[#FFDEF6] dark:border-[#433458] flex items-start gap-3">
                  <Navigation className="w-5 h-5 text-[#0B875B] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#433458] dark:text-white">Turn-by-Turn Routing</div>
                    <div className="text-[11px] text-[#6B5B82] dark:text-slate-300 mt-0.5">Drive, walk, or cycle to mosques and restaurants.</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FFF0F8] dark:bg-[#191124] border border-[#FFDEF6] dark:border-[#433458] flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-[#BF1F46] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#433458] dark:text-white">Ask AI Tab</div>
                    <div className="text-[11px] text-[#6B5B82] dark:text-slate-300 mt-0.5">Instant prayer-aligned day plans on mobile.</div>
                  </div>
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadApk}
                    disabled={apkChecking}
                    className="bg-[#BF1F46] hover:bg-[#8E1632] disabled:opacity-60 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl min-h-[48px] transition-colors cursor-pointer inline-flex items-center gap-2 shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>{apkChecking ? 'Checking APK Package...' : 'Download Android APK'}</span>
                  </button>

                  <a
                    href={EXPO_EAS_BUILDS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-[#FFF0F8] hover:bg-[#FFDEF6] dark:bg-[#191124] dark:hover:bg-[#2D223B] text-[#433458] dark:text-[#FECB00] border border-[#FFDEF6] dark:border-[#433458] font-bold text-xs sm:text-sm px-4 py-3 rounded-xl min-h-[48px] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>EAS Preview Builds</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <span className="text-[11px] font-semibold text-[#6B5B82] dark:text-slate-300">
                    v1.0.0 • Android 8.0+ • Offline Mapbox Ready
                  </span>
                </div>

                {apkNotice && (
                  <div
                    role="status"
                    className="p-3.5 rounded-2xl bg-[#FFF0F8] dark:bg-[#191124] border border-[#FFDEF6] dark:border-[#433458] text-xs text-[#6B5B82] dark:text-slate-200 leading-relaxed"
                  >
                    {apkNotice}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#FFF0F8] dark:bg-[#191124] rounded-2xl border border-[#FFDEF6] dark:border-[#433458] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#BF1F46] dark:text-[#FECB00]">
                <Phone className="w-4 h-4" />
                24/7 Tourist Safety &amp; Hotlines
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-[#FFDEF6] dark:border-[#433458]">
                  <span className="font-semibold">Zamboanga Tourist Police</span>
                  <span className="font-mono font-bold text-[#433458] dark:text-white">+63 62 991 1122</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#FFDEF6] dark:border-[#433458]">
                  <span className="font-semibold">Coast Guard (Western Mindanao)</span>
                  <span className="font-mono font-bold text-[#433458] dark:text-white">+63 917 815 6900</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="font-semibold">City Tourism Helpdesk</span>
                  <span className="font-mono font-bold text-[#433458] dark:text-white">+63 62 991 2656</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#FFDEF6] dark:border-[#433458] bg-[#FFDEF6]/35 dark:bg-[#191124] pt-8 pb-24 sm:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B5B82] dark:text-slate-400">
          <div className="font-serif font-bold text-base text-[#433458] dark:text-white">
            Vinta<span className="text-[#BF1F46] dark:text-[#FECB00]">Go</span> • © 2026 City Government of Zamboanga
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {onOpenMsme && (
              <button
                type="button"
                onClick={onOpenMsme}
                className="font-bold text-[#BF1F46] dark:text-[#FECB00] hover:underline cursor-pointer"
              >
                Register MSME
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="font-bold text-[#433458] dark:text-white hover:underline cursor-pointer"
              >
                Command Center Sign In
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* BOOKING MODAL */}
      {selectedBookingPkg && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
        >
          <div className="bg-[#FFF0F8] dark:bg-[#231932] text-[#433458] dark:text-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-[#FFDEF6] dark:border-[#433458] shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BF1F46] dark:text-[#FECB00]">
                  {selectedBookingPkg.code_label || 'TOUR RESERVATION'}
                </span>
                <h3 id="booking-modal-title" className="font-serif text-xl font-bold text-[#433458] dark:text-white">
                  {selectedBookingPkg.title}
                </h3>
              </div>
              <button
                onClick={closeBookingModal}
                aria-label="Close booking dialog"
                className="w-10 h-10 rounded-xl border border-[#FFDEF6] dark:border-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {bookingSuccess ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-[#0B875B] mx-auto" />
                <h4 className="font-serif text-xl font-bold">Reservation Confirmed</h4>
                <p className="text-xs text-[#6B5B82] dark:text-slate-300">
                  Reference: <strong className="font-mono text-[#433458] dark:text-[#FECB00]">{bookingSuccess}</strong>
                </p>
                <button
                  onClick={closeBookingModal}
                  className="mt-2 bg-[#433458] dark:bg-[#BF1F46] text-white text-xs font-bold px-6 py-3 rounded-xl min-h-[44px] cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="space-y-3">
                {bookingError && (
                  <div role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 px-3 py-2 text-xs font-semibold">
                    {bookingError}
                  </div>
                )}
                <div>
                  <label htmlFor="booking-name" className="block text-xs font-bold mb-1">Full Name</label>
                  <input
                    id="booking-name"
                    required
                    type="text"
                    value={bookingForm.name}
                    onChange={(e) => setBookingForm({ ...bookingForm, name: e.target.value })}
                    placeholder="e.g. Ahmad bin Abdullah"
                    className="w-full rounded-xl border border-[#FFDEF6] dark:border-white/20 bg-white dark:bg-[#191124] px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="booking-email" className="block text-xs font-bold mb-1">Email</label>
                    <input
                      id="booking-email"
                      required
                      type="email"
                      value={bookingForm.email}
                      onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                      placeholder="traveler@email.com"
                      className="w-full rounded-xl border border-[#FFDEF6] dark:border-white/20 bg-white dark:bg-[#191124] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="booking-phone" className="block text-xs font-bold mb-1">Phone / WhatsApp</label>
                    <input
                      id="booking-phone"
                      required
                      type="tel"
                      value={bookingForm.phone}
                      onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })}
                      placeholder="+63 917 ..."
                      className="w-full rounded-xl border border-[#FFDEF6] dark:border-white/20 bg-white dark:bg-[#191124] px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="booking-pax" className="inline-flex items-center gap-1 text-xs font-bold mb-1">
                      <Users className="w-3.5 h-3.5" /> Guests
                    </label>
                    <input
                      id="booking-pax"
                      type="number"
                      min={1}
                      max={20}
                      value={bookingForm.pax}
                      onChange={(e) => setBookingForm({ ...bookingForm, pax: parseInt(e.target.value, 10) || 1 })}
                      className="w-full rounded-xl border border-[#FFDEF6] dark:border-white/20 bg-white dark:bg-[#191124] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="booking-date" className="block text-xs font-bold mb-1">Preferred Date</label>
                    <input
                      id="booking-date"
                      required
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={bookingForm.date}
                      onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })}
                      className="w-full rounded-xl border border-[#FFDEF6] dark:border-white/20 bg-white dark:bg-[#191124] px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="booking-notes" className="block text-xs font-bold mb-1">Dietary or Accessibility Notes</label>
                  <textarea
                    id="booking-notes"
                    rows={2}
                    value={bookingForm.notes}
                    onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                    placeholder="e.g. Strict Tier 1 Halal, wheelchair access..."
                    className="w-full rounded-xl border border-[#FFDEF6] dark:border-white/20 bg-white dark:bg-[#191124] px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={bookingForm.is_pwd}
                    onChange={(e) => setBookingForm({ ...bookingForm, is_pwd: e.target.checked })}
                    className="accent-[#BF1F46]"
                  />
                  PWD / Senior Citizen accessibility assistance needed
                </label>
                <button
                  type="submit"
                  disabled={isBookingSubmitting}
                  className="w-full bg-[#BF1F46] hover:bg-[#8E1632] text-white font-bold text-sm py-3 rounded-xl min-h-[48px] cursor-pointer"
                >
                  {isBookingSubmitting ? 'Confirming...' : 'Confirm Tourist Reservation'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* PERSISTENT BOTTOM-RIGHT FLOATING AI BOT */}
      <FloatingBotWidget onViewPackages={() => scrollTo('packages')} />
    </div>
  );
}
