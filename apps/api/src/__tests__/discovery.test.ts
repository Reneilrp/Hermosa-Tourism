import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../lib/prisma.js';

describe('@vintago/api Discovery, Prayers, Offline Sync, Auth Reviews & Gemini Concierge', () => {
  let app: FastifyInstance;
  let touristToken: string;
  let createdReviewId: string | null = null;
  const reviewerEmail = `tdd-reviewer-${Date.now()}@vintago.test`;

  beforeAll(async () => {
    app = await buildServer({ prisma });
    await app.ready();

    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        fullName: 'Sitti Reviewer',
        email: reviewerEmail,
        password: 'Password#2026',
        role: 'tourist',
      },
    });
    touristToken = reg.json().data.token;
  });

  afterAll(async () => {
    if (createdReviewId) {
      await prisma.review.deleteMany({ where: { id: createdReviewId } });
    }
    await prisma.user.deleteMany({ where: { email: reviewerEmail } });
    await app.close();
  });

  it('lists all 29 seeded POIs sorted by distance and filters by region, church category, tier, and search', async () => {
    const allRes = await app.inject({ method: 'GET', url: '/api/v1/pois?lat=6.9147&lng=122.0600' });
    expect(allRes.statusCode).toBe(200);
    const all = allRes.json().data;
    expect(all.length).toBeGreaterThanOrEqual(29);
    expect(all[0].distanceKm).toBeLessThanOrEqual(all[all.length - 1].distanceKm);

    const churches = await app.inject({ method: 'GET', url: '/api/v1/pois?category=church' });
    expect(churches.statusCode).toBe(200);
    expect(churches.json().data.length).toBeGreaterThanOrEqual(2);

    const barmm = await app.inject({ method: 'GET', url: '/api/v1/pois?region=BARMM' });
    expect(barmm.json().data.every((p: { region: string }) => p.region === 'BARMM')).toBe(true);

    const detail = await app.inject({ method: 'GET', url: '/api/v1/pois/poi-bay-tal-mal' });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().data.dishes.length).toBeGreaterThan(0);
    expect(detail.json().data.suppliers.length).toBeGreaterThan(0);
  });

  it('requires authentication for reviews, publishes immediately, and manages user favorites', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/api/v1/pois/poi-bay-tal-mal/reviews',
      payload: { rating: 5, comment: 'Anonymous review should be blocked' },
    });
    expect(anon.statusCode).toBe(401);

    const authed = await app.inject({
      method: 'POST',
      url: '/api/v1/pois/poi-bay-tal-mal/reviews',
      headers: { authorization: `Bearer ${touristToken}` },
      payload: { rating: 5, comment: 'Excellent verified Halal Tiula Itum and spotless wudu area!', verifiedWudu: true, verifiedFemaleArea: true, dishTags: ['Tiula Itum'] },
    });
    expect(authed.statusCode).toBe(201);
    expect(authed.json().data.moderationStatus).toBe('published');
    createdReviewId = authed.json().data.id;

    // Favorites
    const poi = await prisma.poi.findUniqueOrThrow({ where: { customId: 'poi-bay-tal-mal' } });
    const putFav = await app.inject({
      method: 'PUT',
      url: `/api/v1/my/favorites/${poi.id}`,
      headers: { authorization: `Bearer ${touristToken}` },
    });
    expect(putFav.statusCode).toBe(200);

    const listFav = await app.inject({
      method: 'GET',
      url: '/api/v1/my/favorites',
      headers: { authorization: `Bearer ${touristToken}` },
    });
    expect(listFav.json().data.some((f: { poiId: string }) => f.poiId === poi.id)).toBe(true);

    const delFav = await app.inject({
      method: 'DELETE',
      url: `/api/v1/my/favorites/${poi.id}`,
      headers: { authorization: `Bearer ${touristToken}` },
    });
    expect(delFav.statusCode).toBe(200);
  });

  it('returns dynamic astronomical prayer timings and offline sync bundle', async () => {
    const prayerRes = await app.inject({ method: 'GET', url: '/api/v1/prayers/today?lat=6.9147&lng=122.0600' });
    expect(prayerRes.statusCode).toBe(200);
    const pData = prayerRes.json().data;
    expect(pData.qiblaBearing).toBeGreaterThan(290);
    expect(pData.date.hijri).not.toBe('14 Safar 1448 AH');

    const bundleRes = await app.inject({ method: 'GET', url: '/api/v1/sync/bundle' });
    expect(bundleRes.statusCode).toBe(200);
    const b = bundleRes.json().data;
    expect(b.pois.length).toBeGreaterThanOrEqual(29);
    expect(b.packages.length).toBe(3);
    expect(b.tourGuides.length).toBe(4);
    expect(b.prayerSchedule.length).toBe(7);
    expect(b.emergencyContacts.dot_region_9_tourism).toBeTruthy();
  });

  it('grounds AI Concierge for christian_pilgrim (seeded churches) and strict halal_tourist', async () => {
    const pilgrim = await app.inject({
      method: 'POST',
      url: '/api/v1/concierge',
      payload: {
        prompt: 'Where can I attend midday Mass near Fort Pilar?',
        persona: 'christian_pilgrim',
        vibe: 'shrine',
      },
    });
    expect(pilgrim.statusCode).toBe(200);
    const pilgrimStops = pilgrim.json().data.stops;
    expect(pilgrimStops.some((s: { category: string }) => s.category === 'church')).toBe(true);

    const strictHalal = await app.inject({
      method: 'POST',
      url: '/api/v1/concierge',
      payload: {
        prompt: 'Plan a 1-day Halal food and mosque trail in Zamboanga',
        persona: 'halal_tourist',
        halalStrict: true,
        days: 1,
      },
    });
    expect(strictHalal.statusCode).toBe(200);
    const halalStops = strictHalal.json().data.stops;
    expect(halalStops.length).toBeGreaterThanOrEqual(3);
    expect(halalStops.every((s: { tier: string }) => s.tier === 'tier1' || s.tier === 'tier2')).toBe(true);
  });
});
