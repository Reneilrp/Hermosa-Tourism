import { KAABA_COORDS } from './constants.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

/**
 * Great-circle Haversine distance between two WGS-84 coordinates in kilometers.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  if (!Number.isFinite(lat1) || !Number.isFinite(lng1) || !Number.isFinite(lat2) || !Number.isFinite(lng2)) {
    return 0;
  }
  if (lat1 === lat2 && lng1 === lng2) return 0;

  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const a = sinLat * sinLat + Math.cos(phi1) * Math.cos(phi2) * sinLng * sinLng;
  const c = 2 * Math.asin(Math.min(1, Math.sqrt(a)));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Forward azimuth bearing (0..360 deg from True North) from user coordinates to the Kaaba in Makkah.
 */
export function calculateQiblaBearing(userLat: number, userLng: number): number {
  const lat = Number.isFinite(userLat) ? Math.max(-89.9, Math.min(89.9, userLat)) : 6.9147;
  const lng = Number.isFinite(userLng) ? userLng : 122.06;

  const phi1 = lat * DEG_TO_RAD;
  const phi2 = KAABA_COORDS.latitude * DEG_TO_RAD;
  const deltaLambda = (KAABA_COORDS.longitude - lng) * DEG_TO_RAD;

  const y = Math.sin(deltaLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(deltaLambda);
  const bearing = ((Math.atan2(y, x) * RAD_TO_DEG) % 360 + 360) % 360;
  return Math.round(bearing * 10) / 10;
}

const COMPASS_SECTORS = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
] as const;

export function cardinalDirection(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_SECTORS[idx];
}
