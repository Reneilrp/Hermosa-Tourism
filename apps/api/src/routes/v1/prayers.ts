import type { FastifyInstance } from 'fastify';
import { computeDailyPrayers, ZAMBOANGA_DEFAULT_COORDS } from '@vintago/shared';

export async function registerPrayerRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: { lat?: string; lng?: string; date?: string } }>(
    '/api/v1/prayers/today',
    async (req, reply) => {
      const lat = req.query.lat ? Number(req.query.lat) : ZAMBOANGA_DEFAULT_COORDS.latitude;
      const lng = req.query.lng ? Number(req.query.lng) : ZAMBOANGA_DEFAULT_COORDS.longitude;
      const targetDate = req.query.date ? new Date(req.query.date) : new Date();
      const validDate = Number.isNaN(targetDate.getTime()) ? new Date() : targetDate;

      const schedule = computeDailyPrayers(validDate, lat, lng);
      return reply.send({
        success: true,
        data: schedule,
      });
    }
  );
}
