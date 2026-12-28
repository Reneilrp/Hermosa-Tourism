import { ZAMBOANGA_DEFAULT_COORDS } from './constants.js';
import { calculateQiblaBearing, cardinalDirection } from './geo.js';

export interface PrayerTimings {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

export interface NextPrayerInfo {
  name: 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
  time: string;
  countdown: string;
  minutesRemaining: number;
}

export interface DailyPrayerSchedule {
  timings: PrayerTimings;
  nextPrayer: NextPrayerInfo;
  qiblaBearing: number;
  qiblaCardinal: string;
  calculationMethod: string;
  location: {
    city: string;
    latitude: number;
    longitude: number;
    timezone: string;
  };
  date: {
    iso: string;
    readable: string;
    hijri: string;
  };
}

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function fixAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}

function fixHour(h: number): number {
  return ((h % 24) + 24) % 24;
}

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { declination: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(g * DEG) + 0.02 * Math.sin(2 * g * DEG));
  const e = 23.439 - 0.00000036 * D;
  const RA = (Math.atan2(Math.cos(e * DEG) * Math.sin(L * DEG), Math.cos(L * DEG)) * RAD) / 15;
  const eqTime = q / 15 - fixHour(RA);
  const declination = Math.asin(Math.sin(e * DEG) * Math.sin(L * DEG)) * RAD;
  return { declination, eqTime };
}

function sunAngleTime(angleDeg: number, lat: number, decl: number, midday: number, ccw: boolean): number {
  const cosVal =
    (-Math.sin(angleDeg * DEG) - Math.sin(lat * DEG) * Math.sin(decl * DEG)) /
    (Math.cos(lat * DEG) * Math.cos(decl * DEG));
  const clamped = Math.max(-1, Math.min(1, cosVal));
  const t = (Math.acos(clamped) * RAD) / 15;
  return midday + (ccw ? -t : t);
}

function asrTime(shadowFactor: number, lat: number, decl: number, midday: number): number {
  const angle = -Math.atan(1 / (shadowFactor + Math.tan(Math.abs(lat - decl) * DEG))) * RAD;
  return sunAngleTime(angle, lat, decl, midday, false);
}

function formatHHMM(hoursFloat: number): string {
  const normalized = fixHour(hoursFloat + 0.5 / 60);
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getManilaParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hourNum = Number(map.hour ?? 0) % 24;
  return {
    year: Number(map.year ?? 2026),
    month: Number(map.month ?? 1),
    day: Number(map.day ?? 1),
    hour: hourNum,
    minute: Number(map.minute ?? 0),
  };
}

function formatHijriDate(date: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone: 'Asia/Manila',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
    return formatted.includes('AH') ? formatted : `${formatted} AH`;
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }
}

/**
 * Compute dynamic daily Islamic prayer times using Muslim World League (MWL: Fajr 18 deg, Isha 17 deg, Shafi'i Asr)
 * for Asia/Manila (UTC+8) plus dynamic Umm al-Qura Hijri date and Qibla bearing.
 */
export function computeDailyPrayers(
  now: Date = new Date(),
  latitude: number = ZAMBOANGA_DEFAULT_COORDS.latitude,
  longitude: number = ZAMBOANGA_DEFAULT_COORDS.longitude,
  city: string = ZAMBOANGA_DEFAULT_COORDS.city
): DailyPrayerSchedule {
  const lat = Number.isFinite(latitude) ? Math.max(-65, Math.min(65, latitude)) : ZAMBOANGA_DEFAULT_COORDS.latitude;
  const lng = Number.isFinite(longitude) ? longitude : ZAMBOANGA_DEFAULT_COORDS.longitude;
  const utcOffset = ZAMBOANGA_DEFAULT_COORDS.utcOffsetHours;

  const manila = getManilaParts(now);
  const jd = julianDay(manila.year, manila.month, manila.day) - lng / (15 * 24);
  const { declination, eqTime } = sunPosition(jd + 0.5);

  const midday = fixHour(12 - eqTime) + utcOffset - lng / 15;
  const fajrH = sunAngleTime(18, lat, declination, midday, true);
  const sunriseH = sunAngleTime(0.833, lat, declination, midday, true);
  const dhuhrH = midday + 2 / 60; // 2-minute safety margin past solar zenith
  const asrH = asrTime(1, lat, declination, midday);
  const maghribH = sunAngleTime(0.833, lat, declination, midday, false) + 2 / 60;
  const ishaH = sunAngleTime(17, lat, declination, midday, false);

  const timings: PrayerTimings = {
    fajr: formatHHMM(fajrH),
    sunrise: formatHHMM(sunriseH),
    dhuhr: formatHHMM(dhuhrH),
    asr: formatHHMM(asrH),
    maghrib: formatHHMM(maghribH),
    isha: formatHHMM(ishaH),
  };

  const currentMinutes = manila.hour * 60 + manila.minute;
  const ordered: Array<{ name: NextPrayerInfo['name']; time: string }> = [
    { name: 'Fajr', time: timings.fajr },
    { name: 'Sunrise', time: timings.sunrise },
    { name: 'Dhuhr', time: timings.dhuhr },
    { name: 'Asr', time: timings.asr },
    { name: 'Maghrib', time: timings.maghrib },
    { name: 'Isha', time: timings.isha },
  ];

  let nextPrayer: NextPrayerInfo | null = null;
  for (const item of ordered) {
    const [h, m] = item.time.split(':').map(Number);
    const targetMinutes = h * 60 + m;
    if (targetMinutes > currentMinutes) {
      const diff = targetMinutes - currentMinutes;
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      nextPrayer = {
        name: item.name,
        time: item.time,
        countdown: hrs > 0 ? `in ${hrs}h ${mins}m` : `in ${mins}m`,
        minutesRemaining: diff,
      };
      break;
    }
  }

  if (!nextPrayer) {
    const [fh, fm] = timings.fajr.split(':').map(Number);
    const diff = 24 * 60 - currentMinutes + (fh * 60 + fm);
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    nextPrayer = {
      name: 'Fajr',
      time: timings.fajr,
      countdown: `in ${hrs}h ${mins}m`,
      minutesRemaining: diff,
    };
  }

  const qiblaBearing = calculateQiblaBearing(lat, lng);
  const iso = `${manila.year}-${String(manila.month).padStart(2, '0')}-${String(manila.day).padStart(2, '0')}`;
  const readable = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  return {
    timings,
    nextPrayer,
    qiblaBearing,
    qiblaCardinal: cardinalDirection(qiblaBearing),
    calculationMethod: 'Muslim World League (MWL)',
    location: {
      city,
      latitude: lat,
      longitude: lng,
      timezone: 'Asia/Manila (UTC+8)',
    },
    date: {
      iso,
      readable,
      hijri: formatHijriDate(now),
    },
  };
}

export function computeMultiDayPrayers(
  startDate: Date = new Date(),
  days = 7,
  latitude: number = ZAMBOANGA_DEFAULT_COORDS.latitude,
  longitude: number = ZAMBOANGA_DEFAULT_COORDS.longitude
): DailyPrayerSchedule[] {
  const count = Math.max(1, Math.min(30, Math.floor(days)));
  const out: DailyPrayerSchedule[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
    out.push(computeDailyPrayers(d, latitude, longitude));
  }
  return out;
}
