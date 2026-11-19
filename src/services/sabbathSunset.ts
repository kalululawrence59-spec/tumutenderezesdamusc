export interface UgandaCity {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
}

export const UGANDA_CITIES: UgandaCity[] = [
  { id: 'kampala', name: 'Kampala', region: 'Central Uganda', lat: 0.3476, lng: 32.5825 },
  { id: 'entebbe', name: 'Entebbe', region: 'Central Uganda', lat: 0.0512, lng: 32.4637 },
  { id: 'jinja', name: 'Jinja', region: 'Eastern Uganda', lat: 0.4244, lng: 33.2041 },
  { id: 'mbale', name: 'Mbale', region: 'Eastern Uganda', lat: 1.0821, lng: 34.175 },
  { id: 'mbarara', name: 'Mbarara', region: 'Western Uganda', lat: -0.6072, lng: 30.6545 },
  { id: 'fort_portal', name: 'Fort Portal', region: 'Western Uganda', lat: 0.671, lng: 30.275 },
  { id: 'masaka', name: 'Masaka', region: 'Central Uganda', lat: -0.3338, lng: 31.7341 },
  { id: 'kabale', name: 'Kabale', region: 'Southwestern Uganda', lat: -1.2486, lng: 29.9899 },
  { id: 'gulu', name: 'Gulu', region: 'Northern Uganda', lat: 2.7724, lng: 32.2881 },
  { id: 'lira', name: 'Lira', region: 'Northern Uganda', lat: 2.2499, lng: 32.8998 },
  { id: 'arua', name: 'Arua', region: 'West Nile', lat: 3.0201, lng: 30.9111 }
];

export const UGANDA_TIMEZONE = 'Africa/Kampala';
export const DEFAULT_UGANDA_CITY = UGANDA_CITIES[0];

export interface KampalaTimeParts {
  year: number;
  month: number;
  day: number;
  dateStr: string; // YYYY-MM-DD in Africa/Kampala
  dayIndex: number; // 0 = Sun ... 5 = Fri, 6 = Sat
  weekdayName: string;
  hour: number;
  minute: number;
  second: number;
}

export type SunsetSourceKind = 'live-api' | 'cached' | 'solar-ephemeris' | 'unavailable';

export interface SunsetLookupResult {
  dateStr: string;
  sunsetMs: number | null;
  source: SunsetSourceKind;
  errorMessage?: string;
}

export type SabbathPhase =
  | 'upcoming'           // Sun - Thu (counting down to Friday sunset)
  | 'friday-approaching' // Friday before sunset (reminder + countdown to tonight's sunset)
  | 'during-sabbath'     // Friday sunset until Saturday sunset
  | 'after-sabbath';     // Saturday after sunset (thanksgiving + countdown to next Friday sunset)

export interface CountdownBreakdown {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

const WEEKDAY_MAP: Record<string, { index: number; full: string }> = {
  Sun: { index: 0, full: 'Sunday' },
  Mon: { index: 1, full: 'Monday' },
  Tue: { index: 2, full: 'Tuesday' },
  Wed: { index: 3, full: 'Wednesday' },
  Thu: { index: 4, full: 'Thursday' },
  Fri: { index: 5, full: 'Friday' },
  Sat: { index: 6, full: 'Saturday' }
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getKampalaTimeParts(date: Date = new Date()): KampalaTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: UGANDA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  const year = Number(map.year) || date.getUTCFullYear();
  const month = Number(map.month) || date.getUTCMonth() + 1;
  const day = Number(map.day) || date.getUTCDate();
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute) || 0;
  const second = Number(map.second) || 0;
  const wk = WEEKDAY_MAP[map.weekday] || { index: date.getUTCDay(), full: 'Today' };

  return {
    year,
    month,
    day,
    dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
    dayIndex: wk.index,
    weekdayName: wk.full,
    hour,
    minute,
    second
  };
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function formatKampalaTime(ms: number): string {
  return new Intl.DateTimeFormat('en-UG', {
    timeZone: UGANDA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  }).format(new Date(ms));
}

export function formatKampalaClock(date: Date): string {
  return new Intl.DateTimeFormat('en-UG', {
    timeZone: UGANDA_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(date);
}

export function formatKampalaShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const noonKampala = new Date(`${y}-${pad2(m)}-${pad2(d)}T12:00:00+03:00`);
  return new Intl.DateTimeFormat('en-UG', {
    timeZone: UGANDA_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }).format(noonKampala);
}

/**
 * Astronomical NOAA solar ephemeris calculation for a specific calendar date and coordinates.
 * Used strictly as an offline/unavailable fallback so sunset varies seasonally across the year
 * and never assumes a fixed constant sunset time.
 */
export function calculateAstronomicalSunsetMs(
  dateStr: string,
  lat: number,
  lng: number
): number | null {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return null;

    const startOfYearUtc = Date.UTC(y, 0, 0);
    const targetUtcMidnight = Date.UTC(y, m - 1, d);
    const dayOfYear = Math.floor((targetUtcMidnight - startOfYearUtc) / 86400000);

    // Evaluate solar position near Uganda evening (~15.67 UTC = 18:40 EAT)
    const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (15.67 - 12) / 24);

    const eqTimeMinutes =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma));

    const declRad =
      0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);

    const latRad = (lat * Math.PI) / 180;
    const zenithRad = (90.833 * Math.PI) / 180;

    const cosHaRaw =
      Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(declRad)) -
      Math.tan(latRad) * Math.tan(declRad);

    const cosHa = Math.max(-1, Math.min(1, cosHaRaw));
    const haDeg = (Math.acos(cosHa) * 180) / Math.PI;

    const sunsetUtcMinutes = 720 - 4 * (lng - haDeg) - eqTimeMinutes;
    return targetUtcMidnight + Math.round(sunsetUtcMinutes * 60 * 1000);
  } catch {
    return null;
  }
}

const CACHE_KEY_PREFIX = 'tumutendereze_sunset_v1';
const memorySunsetCache = new Map<string, number>();

function readCachedSunset(cityId: string, dateStr: string): number | null {
  const key = `${CACHE_KEY_PREFIX}_${cityId}_${dateStr}`;
  const inMem = memorySunsetCache.get(key);
  if (typeof inMem === 'number' && !Number.isNaN(inMem)) return inMem;

  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.sunsetMs === 'number' && !Number.isNaN(parsed.sunsetMs)) {
      memorySunsetCache.set(key, parsed.sunsetMs);
      return parsed.sunsetMs;
    }
  } catch {
    // Ignore storage read restrictions
  }
  return null;
}

function writeCachedSunset(cityId: string, dateStr: string, sunsetMs: number): void {
  const key = `${CACHE_KEY_PREFIX}_${cityId}_${dateStr}`;
  memorySunsetCache.set(key, sunsetMs);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        key,
        JSON.stringify({ sunsetMs, savedAt: Date.now() })
      );
    }
  } catch {
    // Ignore quota/private mode errors
  }
}

/**
 * Fetches accurate location-based sunset time for a Ugandan city and date
 * from Sunrise-Sunset.org, caching per city/date and falling back cleanly
 * to seasonal astronomical calculation if live network data is unavailable.
 */
export async function fetchLocationSunsetForDate(
  city: UgandaCity,
  dateStr: string,
  options?: { forceRefresh?: boolean }
): Promise<SunsetLookupResult> {
  if (!options?.forceRefresh) {
    const cachedMs = readCachedSunset(city.id, dateStr);
    if (cachedMs !== null) {
      return { dateStr, sunsetMs: cachedMs, source: 'cached' };
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6500);

  try {
    const url = `https://api.sunrise-sunset.org/json?lat=${encodeURIComponent(
      city.lat
    )}&lng=${encodeURIComponent(city.lng)}&date=${encodeURIComponent(dateStr)}&formatted=0`;

    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Sunset service returned HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data?.status !== 'OK' || !data?.results?.sunset) {
      throw new Error('Sunset response missing valid timing data');
    }

    const sunsetMs = Date.parse(String(data.results.sunset));
    if (Number.isNaN(sunsetMs)) {
      throw new Error('Could not parse sunset timestamp');
    }

    writeCachedSunset(city.id, dateStr, sunsetMs);
    return { dateStr, sunsetMs, source: 'live-api' };
  } catch (err: any) {
    const ephemerisMs = calculateAstronomicalSunsetMs(dateStr, city.lat, city.lng);
    if (ephemerisMs !== null) {
      return {
        dateStr,
        sunsetMs: ephemerisMs,
        source: 'solar-ephemeris',
        errorMessage:
          err?.name === 'AbortError'
            ? 'Live sunset lookup timed out; using astronomical solar calculation.'
            : 'Live sunset service unavailable; using astronomical solar calculation.'
      };
    }

    return {
      dateStr,
      sunsetMs: null,
      source: 'unavailable',
      errorMessage: 'Sunset data is currently unavailable. Please try refreshing.'
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface WeekendTargetDates {
  /** Friday of the current/upcoming Sabbath weekend (used for Friday Sunset -> Saturday Sunset). */
  currentWeekendFridayDate: string;
  /** Saturday of the current/upcoming Sabbath weekend. */
  currentWeekendSaturdayDate: string;
  /** Next week's Friday (needed after Saturday sunset to count down to next Sabbath). */
  followingFridayDate: string;
}

export function getWeekendTargetDates(now: Date = new Date()): WeekendTargetDates {
  const parts = getKampalaTimeParts(now);

  if (parts.dayIndex === 5) {
    // Friday
    return {
      currentWeekendFridayDate: parts.dateStr,
      currentWeekendSaturdayDate: addDaysToDateStr(parts.dateStr, 1),
      followingFridayDate: addDaysToDateStr(parts.dateStr, 7)
    };
  }

  if (parts.dayIndex === 6) {
    // Saturday
    return {
      currentWeekendFridayDate: addDaysToDateStr(parts.dateStr, -1),
      currentWeekendSaturdayDate: parts.dateStr,
      followingFridayDate: addDaysToDateStr(parts.dateStr, 6)
    };
  }

  // Sunday (0) through Thursday (4)
  const daysUntilFriday = 5 - parts.dayIndex;
  const nextFri = addDaysToDateStr(parts.dateStr, daysUntilFriday);
  return {
    currentWeekendFridayDate: nextFri,
    currentWeekendSaturdayDate: addDaysToDateStr(nextFri, 1),
    followingFridayDate: addDaysToDateStr(nextFri, 7)
  };
}

export function getCountdownBreakdown(targetMs: number, nowMs: number): CountdownBreakdown {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { totalMs: diff, days, hours, minutes, seconds };
}

export function determineSabbathPhase(
  nowMs: number,
  parts: KampalaTimeParts,
  fridaySunsetMs: number | null,
  saturdaySunsetMs: number | null
): SabbathPhase {
  if (parts.dayIndex === 5) {
    if (fridaySunsetMs !== null && nowMs >= fridaySunsetMs) {
      return 'during-sabbath';
    }
    return 'friday-approaching';
  }

  if (parts.dayIndex === 6) {
    if (saturdaySunsetMs !== null && nowMs >= saturdaySunsetMs) {
      return 'after-sabbath';
    }
    return 'during-sabbath';
  }

  return 'upcoming';
}
