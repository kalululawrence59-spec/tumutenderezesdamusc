import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Sun,
  Sunset,
  Clock,
  MapPin,
  RefreshCw,
  Heart,
  BookOpen,
  AlertCircle,
  Calendar
} from 'lucide-react';
import {
  UGANDA_CITIES,
  DEFAULT_UGANDA_CITY,
  UgandaCity,
  SunsetLookupResult,
  getKampalaTimeParts,
  getWeekendTargetDates,
  fetchLocationSunsetForDate,
  determineSabbathPhase,
  getCountdownBreakdown,
  formatKampalaTime,
  formatKampalaClock,
  formatKampalaShortDate
} from '../services/sabbathSunset';

const CITY_STORAGE_KEY = 'tumutendereze_sabbath_uganda_city_v1';

function readSavedCity(): UgandaCity {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const savedId = window.localStorage.getItem(CITY_STORAGE_KEY);
      const found = UGANDA_CITIES.find((c) => c.id === savedId);
      if (found) return found;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_UGANDA_CITY;
}

export const SabbathAlertSection: React.FC = () => {
  const [selectedCity, setSelectedCity] = useState<UgandaCity>(readSavedCity);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isLoadingSunset, setIsLoadingSunset] = useState<boolean>(true);
  const [fridaySunset, setFridaySunset] = useState<SunsetLookupResult | null>(null);
  const [saturdaySunset, setSaturdaySunset] = useState<SunsetLookupResult | null>(null);
  const [nextFridaySunset, setNextFridaySunset] = useState<SunsetLookupResult | null>(null);

  // Live 1-second tick for Uganda clock and countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const kampalaParts = useMemo(() => getKampalaTimeParts(nowDate), [nowDate]);
  const weekendDates = useMemo(() => getWeekendTargetDates(nowDate), [nowDate]);

  const loadSunsetSchedule = useCallback(
    async (city: UgandaCity, datesKey: { fri: string; sat: string; nextFri: string }, forceRefresh = false) => {
      setIsLoadingSunset(true);
      try {
        const [friRes, satRes, nextFriRes] = await Promise.all([
          fetchLocationSunsetForDate(city, datesKey.fri, { forceRefresh }),
          fetchLocationSunsetForDate(city, datesKey.sat, { forceRefresh }),
          fetchLocationSunsetForDate(city, datesKey.nextFri, { forceRefresh })
        ]);
        setFridaySunset(friRes);
        setSaturdaySunset(satRes);
        setNextFridaySunset(nextFriRes);
      } catch {
        setFridaySunset({
          dateStr: datesKey.fri,
          sunsetMs: null,
          source: 'unavailable',
          errorMessage: 'Unable to load sunset schedule right now.'
        });
        setSaturdaySunset({
          dateStr: datesKey.sat,
          sunsetMs: null,
          source: 'unavailable',
          errorMessage: 'Unable to load sunset schedule right now.'
        });
        setNextFridaySunset({
          dateStr: datesKey.nextFri,
          sunsetMs: null,
          source: 'unavailable'
        });
      } finally {
        setIsLoadingSunset(false);
      }
    },
    []
  );

  // Re-fetch when selected Uganda city or Kampala calendar date changes
  useEffect(() => {
    loadSunsetSchedule(selectedCity, {
      fri: weekendDates.currentWeekendFridayDate,
      sat: weekendDates.currentWeekendSaturdayDate,
      nextFri: weekendDates.followingFridayDate
    });
  }, [
    selectedCity,
    weekendDates.currentWeekendFridayDate,
    weekendDates.currentWeekendSaturdayDate,
    weekendDates.followingFridayDate,
    loadSunsetSchedule
  ]);

  const handleCityChange = (cityId: string) => {
    const city = UGANDA_CITIES.find((c) => c.id === cityId) || DEFAULT_UGANDA_CITY;
    setSelectedCity(city);
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, city.id);
    } catch {
      // Ignore storage write errors
    }
  };

  const handleRetry = () => {
    loadSunsetSchedule(
      selectedCity,
      {
        fri: weekendDates.currentWeekendFridayDate,
        sat: weekendDates.currentWeekendSaturdayDate,
        nextFri: weekendDates.followingFridayDate
      },
      true
    );
  };

  const fridayMs = fridaySunset?.sunsetMs ?? null;
  const saturdayMs = saturdaySunset?.sunsetMs ?? null;
  const nextFridayMs = nextFridaySunset?.sunsetMs ?? null;

  const phase = determineSabbathPhase(nowMs, kampalaParts, fridayMs, saturdayMs);

  // Determine countdown target timestamp (always aiming at next Sabbath Friday sunset,
  // or Saturday sunset closing time while currently inside the holy Sabbath hours)
  const countdownTargetMs =
    phase === 'during-sabbath'
      ? saturdayMs
      : phase === 'after-sabbath'
        ? nextFridayMs
        : fridayMs;

  const countdown =
    countdownTargetMs !== null ? getCountdownBreakdown(countdownTargetMs, nowMs) : null;

  const isUnavailable =
    !isLoadingSunset &&
    (countdownTargetMs === null ||
      fridaySunset?.source === 'unavailable' ||
      saturdaySunset?.source === 'unavailable');

  const isUsingEphemerisFallback =
    !isLoadingSunset &&
    !isUnavailable &&
    (fridaySunset?.source === 'solar-ephemeris' || saturdaySunset?.source === 'solar-ephemeris');

  // Formatted Uganda sunset times
  const fridaySunsetDisplay =
    fridayMs !== null ? `${formatKampalaTime(fridayMs)} EAT` : 'Unavailable';
  const saturdaySunsetDisplay =
    saturdayMs !== null ? `${formatKampalaTime(saturdayMs)} EAT` : 'Unavailable';
  const fridayDateDisplay =
    phase === 'after-sabbath'
      ? formatKampalaShortDate(weekendDates.followingFridayDate)
      : formatKampalaShortDate(weekendDates.currentWeekendFridayDate);

  // Phase-specific devotional copy and styling
  const phaseContent = (() => {
    switch (phase) {
      case 'friday-approaching':
        return {
          kicker: 'Friday Preparation Day Reminder',
          headline: 'The Sabbath Is Approaching Today',
          description:
            fridayMs !== null
              ? `Prepare your heart, family, and home for holy rest. Sacred Sabbath hours begin tonight at sunset (${fridaySunsetDisplay}) in ${selectedCity.name}, Uganda.`
              : `Prepare your heart, family, and home for holy rest. The Seventh-day Sabbath begins tonight at sunset in ${selectedCity.name}, Uganda.`,
          blessingLine: 'Happy Sabbath! May God bless you.',
          countdownTitle: 'Time Until Sabbath Begins (Friday Sunset)',
          accentBorder: 'border-amber-400/40',
          accentGlow: 'bg-amber-500/15',
          kickerColor: 'text-amber-300',
          headlineColor: 'text-amber-100',
          tileStyle: 'bg-amber-500/10 border-amber-400/30 text-amber-200',
          scripture: '"Remember the Sabbath day, to keep it holy." — Exodus 20:8'
        };

      case 'during-sabbath':
        return {
          kicker: 'Holy Sabbath Hours · Friday Sunset to Saturday Sunset',
          headline: 'Happy Sabbath! May God bless you.',
          description:
            saturdayMs !== null
              ? `Welcome into the sacred rest of the Seventh-day Sabbath. Rejoice in worship and sacred music from Friday sunset until Saturday sunset (${saturdaySunsetDisplay}) in ${selectedCity.name}, Uganda.`
              : `Welcome into the sacred rest of the Seventh-day Sabbath. Rejoice in worship and sacred music from Friday sunset until Saturday sunset in ${selectedCity.name}, Uganda.`,
          blessingLine: '“Call the Sabbath a delight, the holy day of the Lord honorable.”',
          countdownTitle: 'Sacred Sabbath Hours Remaining (Until Saturday Sunset)',
          accentBorder: 'border-emerald-400/40',
          accentGlow: 'bg-emerald-500/15',
          kickerColor: 'text-emerald-300',
          headlineColor: 'text-white',
          tileStyle: 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200',
          scripture: '"The Sabbath was made for man... the Son of Man is Lord of the Sabbath." — Mark 2:27-28'
        };

      case 'after-sabbath':
        return {
          kicker: 'Sabbath Closing Thanksgiving',
          headline: 'Thank God for a Blessed Sabbath',
          description:
            'We give thanks to Almighty God for the gift of the Seventh-day Sabbath, His refreshing peace, and His faithfulness over our worship today. May His grace guide your new week.',
          blessingLine: 'Happy Sabbath! May God bless you in the week ahead.',
          countdownTitle: 'Countdown to Next Sabbath (Friday Sunset)',
          accentBorder: 'border-indigo-400/35',
          accentGlow: 'bg-indigo-500/15',
          kickerColor: 'text-indigo-300',
          headlineColor: 'text-white',
          tileStyle: 'bg-indigo-500/10 border-indigo-400/25 text-indigo-200',
          scripture: '"O give thanks unto the Lord, for He is good: for His mercy endureth for ever." — Psalm 107:1'
        };

      case 'upcoming':
      default:
        return {
          kicker: 'Weekly Sabbath Alert',
          headline: 'Countdown to the Next Holy Sabbath',
          description:
            fridayMs !== null
              ? `Looking forward to sacred Sabbath rest beginning Friday (${formatKampalaShortDate(weekendDates.currentWeekendFridayDate)}) at sunset (${fridaySunsetDisplay}) in ${selectedCity.name}, Uganda.`
              : `Looking forward to sacred Sabbath rest beginning Friday at sunset in ${selectedCity.name}, Uganda.`,
          blessingLine: 'Happy Sabbath! May God bless you.',
          countdownTitle: 'Countdown to Next Sabbath (Friday Sunset)',
          accentBorder: 'border-amber-500/25',
          accentGlow: 'bg-amber-500/10',
          kickerColor: 'text-amber-400',
          headlineColor: 'text-white',
          tileStyle: 'bg-white/[0.04] border-white/10 text-amber-200',
          scripture: '"And God blessed the seventh day and sanctified it." — Genesis 2:3'
        };
    }
  })();

  const padUnit = (n: number) => String(n).padStart(2, '0');

  return (
    <section
      aria-label="Sabbath Alert"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2"
    >
      <div
        className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0B1221] via-[#0F1E42] to-[#080F21] border border-white/10 shadow-xl shadow-black/40 p-5 sm:p-7 text-white"
      >
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#0B1F4D] flex items-center justify-center shrink-0">
                  {phase === 'during-sabbath' ? (
                    <Sun className="w-4 h-4" />
                  ) : phase === 'after-sabbath' ? (
                    <Heart className="w-4 h-4" />
                  ) : (
                    <Sunset className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-amber-300">
                    {phaseContent.kicker}
                  </p>
                  <p className="text-xs text-blue-200 flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="w-3 h-3 text-blue-300 shrink-0" />
                    <span>Uganda Time: {formatKampalaClock(nowDate)} EAT</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <label htmlFor="sabbath-uganda-city" className="sr-only">
                  Select Uganda city for sunset timing
                </label>
                <select
                  id="sabbath-uganda-city"
                  value={selectedCity.id}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="bg-[#08163A] border border-blue-700 hover:border-amber-400 focus:border-amber-400 focus:outline-none rounded-xl px-2.5 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  {UGANDA_CITIES.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}, Uganda
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-balance leading-tight text-white">
                {phaseContent.headline}
              </h2>

              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-2xl">
                {phaseContent.description}
              </p>

              <div className="pt-1 space-y-1">
                {phase !== 'during-sabbath' && (
                  <p className="text-xs sm:text-sm font-semibold text-amber-300">
                    {phaseContent.blessingLine}
                  </p>
                )}
                <p className="text-xs text-blue-200 italic flex items-start gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{phaseContent.scripture}</span>
                </p>
              </div>
            </div>

            {(isUnavailable || isUsingEphemerisFallback) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-xs text-blue-100">
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isUnavailable
                      ? fridaySunset?.errorMessage ||
                        'Sunset data is currently unavailable. Please retry in a moment.'
                      : fridaySunset?.errorMessage ||
                        `Showing solar calculation for ${selectedCity.name}, Uganda.`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={isLoadingSunset}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingSunset ? 'animate-spin' : ''}`} />
                  <span>Retry</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Live Countdown */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#08163A]/90 border border-blue-800/60 p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-blue-100">
                  {phaseContent.countdownTitle}
                </p>
                {isLoadingSunset && (
                  <span className="text-[11px] text-amber-300 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Updating...</span>
                  </span>
                )}
              </div>

              {isLoadingSunset && !countdown ? (
                <div className="grid grid-cols-4 gap-2">
                  {['Days', 'Hours', 'Min', 'Sec'].map((label) => (
                    <div
                      key={label}
                      className="rounded-xl bg-white/10 py-3 px-2 text-center animate-pulse"
                    >
                      <div className="h-7 bg-white/15 rounded w-10 mx-auto mb-1" />
                      <div className="text-[10px] text-blue-200 uppercase">{label}</div>
                    </div>
                  ))}
                </div>
              ) : countdown ? (
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { value: String(countdown.days), label: 'Days' },
                    { value: padUnit(countdown.hours), label: 'Hours' },
                    { value: padUnit(countdown.minutes), label: 'Minutes' },
                    { value: padUnit(countdown.seconds), label: 'Seconds' }
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="rounded-xl bg-white/10 border border-white/15 py-2.5 sm:py-3 px-1.5 text-center"
                    >
                      <span className="block text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-amber-400 leading-none">
                        {unit.value}
                      </span>
                      <span className="block text-[10px] sm:text-[11px] text-blue-100 font-medium mt-1.5">
                        {unit.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-center space-y-2">
                  <p className="text-xs text-blue-100">
                    Countdown is paused while sunset timing data is unavailable.
                  </p>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Sunset Time</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10 text-xs">
                <div className="space-y-0.5">
                  <span className="text-[11px] text-blue-200 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-amber-400" />
                    <span>
                      {phase === 'after-sabbath' ? 'Next Friday Sunset' : 'Friday Sunset'}
                    </span>
                  </span>
                  <p className="font-mono tabular-nums font-bold text-amber-300">
                    {phase === 'after-sabbath'
                      ? nextFridayMs !== null
                        ? `${formatKampalaTime(nextFridayMs)} EAT`
                        : 'Unavailable'
                      : fridaySunsetDisplay}
                  </p>
                  <p className="text-[11px] text-blue-300">{fridayDateDisplay}</p>
                </div>

                <div className="space-y-0.5">
                  <span className="text-[11px] text-blue-200 flex items-center gap-1">
                    <Sunset className="w-3 h-3 text-amber-400" />
                    <span>Saturday Sunset</span>
                  </span>
                  <p className="font-mono tabular-nums font-bold text-white">
                    {saturdaySunsetDisplay}
                  </p>
                  <p className="text-[11px] text-blue-300">
                    {formatKampalaShortDate(weekendDates.currentWeekendSaturdayDate)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
