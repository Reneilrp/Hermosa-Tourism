import type { FastifyInstance } from 'fastify';
import { computeDailyPrayers, conciergeRequestSchema } from '@vintago/shared';

interface ConciergeStop {
  time: string;
  prayer_note: string;
  poi_id: string;
  poi_name: string;
  category: string;
  tier: string;
  tip: string;
}

interface ConciergeResponseData {
  response_type: 'direct_answer' | 'itinerary';
  title: string;
  summary: string;
  recommended_package: { package_code: string; reason: string };
  stops: ConciergeStop[];
  halal_assurance_note: string;
}

function resolveResponseMode(prompt: string, days: number, explicitMode: 'auto' | 'direct' | 'itinerary'): 'direct' | 'itinerary' {
  if (explicitMode === 'direct' || explicitMode === 'itinerary') return explicitMode;
  if (days > 1) return 'itinerary';
  const lower = prompt.toLowerCase();
  const itineraryKw = ['itinerary', 'day tour', 'day trail', '1-day', '2-day', '3-day', 'schedule', 'plan a', 'full day', 'all day'];
  if (itineraryKw.some((k) => lower.includes(k))) return 'itinerary';
  const directKw = ['near me', 'nearby', 'closest', 'nearest', 'where ', 'what time', 'what are', 'which ', 'how ', 'recommend', 'best ', 'package', '?'];
  if (directKw.some((k) => lower.includes(k))) return 'direct';
  return 'itinerary';
}

export async function registerConciergeRoutes(
  app: FastifyInstance,
  opts?: { geminiFetcher?: typeof fetch }
): Promise<void> {
  const fetcher = opts?.geminiFetcher ?? fetch;

  app.post(
    '/api/v1/concierge',
    { config: { rateLimit: { max: process.env.NODE_ENV === 'test' ? 100 : 15, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = conciergeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Please enter a prompt (2-600 characters).',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const { prompt, days, vibe, halalStrict, persona, mode, history } = parsed.data;
      const responseMode = resolveResponseMode(prompt, days, mode);
      const todayPrayers = computeDailyPrayers(new Date());

      const pois = await app.prisma.poi.findMany({
        where: {
          isActive: true,
          ...(halalStrict
            ? {
                OR: [
                  { tier: { in: ['tier1', 'tier2'] } },
                  ...(persona === 'christian_pilgrim' ? [{ category: 'church' as const }] : []),
                ],
              }
            : {}),
        },
        orderBy: [{ isPromoted: 'desc' }, { rating: 'desc' }],
        select: {
          id: true,
          customId: true,
          name: true,
          category: true,
          tier: true,
          cuisine: true,
          address: true,
          operatingHours: true,
          priceRange: true,
          hasPrayerRoom: true,
          rating: true,
        },
      });

      const packages = await app.prisma.tourPackage.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { packageCode: true, title: true, duration: true, pricePhp: true },
      });

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

      if (apiKey && pois.length > 0) {
        const personaGuidance =
          persona === 'christian_pilgrim'
            ? 'Traveler is a Christian/Catholic pilgrim. Highlight Fort Pilar Marian Shrine and Metropolitan Cathedral alongside Zamboanga heritage & dining, respecting Mass windows (6:00 AM, 12:15 PM, 5:30 PM).'
            : persona === 'foreign_tourist'
              ? 'Traveler is an international heritage explorer. Curate Zamboanga cultural, coastal, and culinary highlights inclusively.'
              : `Traveler is a Muslim/Halal traveler. Align daytime schedules around today's prayer windows (Dhuhr ${todayPrayers.timings.dhuhr}, Asr ${todayPrayers.timings.asr}, Maghrib ${todayPrayers.timings.maghrib}) and prioritize NCMF-certified & Muslim-owned spots.`;

        const systemInstruction = [
          'You are VintaGo AI, an expert inclusive tourism & Halal heritage concierge for Zamboanga City & Region IX/BARMM.',
          'ONLY recommend places from poi_catalog using exact poi_id and poi_name values.',
          personaGuidance,
          responseMode === 'direct'
            ? 'Answer directly in 2-3 sentences and return only the 2 to 4 best matching places.'
            : 'Build a natural time-slotted itinerary matching the requested days and vibe.',
          'Return strictly valid JSON: {"response_type":"direct_answer|itinerary","title":"...","summary":"...","recommended_package":{"package_code":"package_a|package_b|package_c","reason":"..."},"stops":[{"time":"...","prayer_note":"...","poi_id":"...","poi_name":"...","category":"...","tier":"...","tip":"..."}],"halal_assurance_note":"..."}',
        ].join('\n');

        const contents = [
          ...(history ?? []).map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
          {
            role: 'user',
            parts: [
              {
                text: JSON.stringify({
                  traveler_request: prompt,
                  response_mode: responseMode,
                  traveler_persona: persona,
                  days,
                  vibe,
                  halal_strict_only: halalStrict,
                  today_prayers: todayPrayers.timings,
                  available_packages: packages,
                  poi_catalog: pois.map((p) => ({
                    poi_id: p.customId,
                    name: p.name,
                    category: p.category,
                    tier: p.tier,
                    highlight: p.cuisine,
                    address: p.address,
                    hours: p.operatingHours,
                    has_prayer_room: p.hasPrayerRoom,
                    rating: p.rating,
                  })),
                }),
              },
            ],
          },
        ];

        try {
          const res = await fetcher(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents,
                generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
              }),
              signal: AbortSignal.timeout(15_000),
            }
          );

          if (res.ok) {
            const payload = (await res.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
            const decoded = rawText ? (JSON.parse(rawText) as Partial<ConciergeResponseData>) : null;
            const validIds = new Set(pois.map((p) => p.customId));
            const verifiedStops = Array.isArray(decoded?.stops)
              ? decoded.stops.filter((s) => typeof s?.poi_id === 'string' && validIds.has(s.poi_id))
              : [];
            if (decoded && verifiedStops.length > 0) {
              return reply.send({
                success: true,
                source: 'gemini-api',
                model,
                data: {
                  ...decoded,
                  stops: verifiedStops,
                  response_type: decoded.response_type ?? (responseMode === 'direct' ? 'direct_answer' : 'itinerary'),
                },
              });
            }
          }
        } catch {
          // Graceful deterministic fallback below
        }
      }

      // Deterministic Grounded Fallback
      const lower = prompt.toLowerCase();
      const dining = pois.filter((p) => p.category === 'dining');
      const worship = pois.filter((p) => p.category === 'worship');
      const churches = pois.filter((p) => p.category === 'church');
      const cultural = pois.filter((p) => p.category === 'cultural' || p.category === 'market');

      const preferFood = vibe === 'food' || lower.includes('food') || lower.includes('satti') || lower.includes('seafood');
      const preferMosque = vibe === 'mosque' || lower.includes('mosque') || lower.includes('masjid');
      const preferShrine =
        persona === 'christian_pilgrim' ||
        vibe === 'shrine' ||
        lower.includes('church') ||
        lower.includes('cathedral') ||
        lower.includes('mass') ||
        lower.includes('shrine');

      type SlotSpec = { time: string; prayer_note: string; pool: typeof pois };
      let slots: SlotSpec[];

      if (responseMode === 'direct') {
        if (preferShrine) {
          slots = [
            { time: 'Mass: 6 AM, 12:15 & 5:30 PM', prayer_note: 'Marian Shrine & candle devotion', pool: churches },
            { time: 'Cathedral Mass', prayer_note: 'Downtown Zamboanga archdiocesan parish', pool: churches },
            { time: 'Adjacent Heritage', prayer_note: '17th-century fortress museum', pool: cultural },
          ];
        } else if (preferMosque) {
          slots = [
            { time: `Dhuhr ${todayPrayers.timings.dhuhr}`, prayer_note: 'Grand Mosque wudu & female hall', pool: worship },
            { time: `Asr ${todayPrayers.timings.asr}`, prayer_note: 'Historic Zamboanga masjid', pool: worship },
            { time: 'Nearby Halal Meal', prayer_note: 'NCMF-verified kitchen', pool: dining },
          ];
        } else {
          slots = [
            { time: 'Top Halal Match', prayer_note: 'NCMF-certified / Muslim-owned', pool: dining },
            { time: 'Local Specialty', prayer_note: 'Downtown Zamboanga favorite', pool: dining },
            { time: 'Nearest Mosque', prayer_note: `Dhuhr ${todayPrayers.timings.dhuhr} · Wudu available`, pool: worship },
          ];
        }
      } else if (persona === 'christian_pilgrim' || preferShrine) {
        slots = [
          { time: '08:00 AM', prayer_note: 'Morning Mass & Heritage Start', pool: churches.length ? churches : cultural },
          { time: '10:00 AM', prayer_note: '17th-Century Heritage Walk', pool: cultural },
          { time: '12:15 PM', prayer_note: 'Midday Shrine Mass & Candle Prayer', pool: churches.length ? churches : cultural },
          { time: '01:30 PM', prayer_note: 'Zamboanga Culinary Lunch', pool: dining },
          { time: '05:15 PM', prayer_note: 'Evening Cathedral Mass / Sunset Walk', pool: churches.length ? churches : dining },
        ];
      } else if (persona === 'foreign_tourist') {
        slots = [
          { time: '09:00 AM', prayer_note: 'Morning Heritage Landmark', pool: cultural },
          { time: '11:00 AM', prayer_note: 'Historic Faith Architecture', pool: [...churches, ...worship] },
          { time: '12:30 PM', prayer_note: 'Zamboanga Culinary Stop', pool: dining },
          { time: '03:00 PM', prayer_note: 'Local Souk & Yakan Weaving', pool: cultural },
          { time: '05:45 PM', prayer_note: 'Sunset Seafood Dinner', pool: dining },
        ];
      } else {
        slots = [
          { time: '08:30 AM', prayer_note: `Morning start after Fajr (${todayPrayers.timings.fajr})`, pool: preferFood ? dining : cultural },
          { time: '11:45 AM', prayer_note: `Dhuhr prayer window (${todayPrayers.timings.dhuhr})`, pool: worship },
          { time: '01:00 PM', prayer_note: 'Post-Dhuhr verified Halal lunch', pool: dining },
          { time: '03:15 PM', prayer_note: `Asr prayer stop (${todayPrayers.timings.asr})`, pool: worship },
          { time: '05:45 PM', prayer_note: `Maghrib (${todayPrayers.timings.maghrib}) & dinner`, pool: dining },
        ];
      }

      const used = new Set<string>();
      const stops: ConciergeStop[] = [];
      for (const s of slots) {
        const pick = s.pool.find((p) => !used.has(p.customId)) ?? pois.find((p) => !used.has(p.customId));
        if (!pick) continue;
        used.add(pick.customId);
        stops.push({
          time: s.time,
          prayer_note: s.prayer_note,
          poi_id: pick.customId,
          poi_name: pick.name,
          category: pick.category,
          tier: pick.tier,
          tip: pick.cuisine || pick.address,
        });
      }

      const data: ConciergeResponseData = {
        response_type: responseMode === 'direct' ? 'direct_answer' : 'itinerary',
        title:
          responseMode === 'direct'
            ? 'Verified Zamboanga Matches'
            : persona === 'christian_pilgrim'
              ? 'Zamboanga Shrine & Heritage Trail'
              : persona === 'foreign_tourist'
                ? 'Zamboanga Cultural & Culinary Trail'
                : `${days > 1 ? `${days}-Day ` : ''}Prayer-Aligned Zamboanga Trail`,
        summary: `Grounded picks for "${prompt}": ${stops.slice(0, 3).map((s) => s.poi_name).join(', ')}.`,
        recommended_package: {
          package_code: days >= 2 ? 'package_a' : 'package_b',
          reason:
            days >= 2
              ? 'Includes private AC van transfers, accredited bilingual guide, and prayer-aligned itinerary.'
              : 'Great for a flexible city loop with priority heritage passes and MSME dining perks.',
        },
        stops,
        halal_assurance_note:
          persona === 'christian_pilgrim'
            ? 'Includes Fort Pilar Marian Shrine (daily Masses 6:00 AM, 12:15 PM, 5:30 PM) and Metropolitan Cathedral.'
            : persona === 'foreign_tourist'
              ? 'Balanced cross-cultural route spanning historic Spanish forts, mosques, shrines, and coastal cuisine.'
              : halalStrict
                ? 'Strict Tier 1 NCMF-certified & Tier 2 Muslim-owned venues filtered with nearby wudu facilities.'
                : 'Includes verified Region IX/BARMM Halal-friendly dining and cultural venues; enable Strict Halal filter for Tier 1–2 only.',
      };

      return reply.send({
        success: true,
        source: 'grounded-fallback',
        model,
        data,
      });
    }
  );
}
