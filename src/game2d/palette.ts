import type { SeasonId, TimePhase, WeatherType } from '../systems/types';

export function getTimePhase(timeOfDay: number): TimePhase {
  if (timeOfDay < 0.44) return 'morning';
  if (timeOfDay < 0.68) return 'golden';
  if (timeOfDay < 0.84) return 'sunset';
  return 'night';
}

export function formatTimeClock(timeOfDay: number): string {
  // 0.0 => 6:00 AM, 0.5 => 2:00 PM, 1.0 => 10:00 PM (16 cozy hours)
  const totalMinutes = Math.floor(6 * 60 + Math.min(0.999, Math.max(0, timeOfDay)) * 16 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const m = Math.floor((totalMinutes % 60) / 10) * 10;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = ((h24 + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface SkyPalette {
  top: string;
  mid: string;
  horizon: string;
  hillFar: string;
  hillMid: string;
  hillNear: string;
  cloud: string;
  celestial: string;
  sunOpacity: number;
  moonOpacity: number;
  starsOpacity: number;
  tint: string;
}

export function getSkyPalette(phase: TimePhase, season: SeasonId, weather: WeatherType): SkyPalette {
  const isWet = weather === 'rain' || weather === 'drizzle';
  const seasonHill =
    season === 'autumn'
      ? { far: '#C8A382', mid: '#B98756', near: '#98A35C' }
      : season === 'winter'
        ? { far: '#C9D8E2', mid: '#B3C7D6', near: '#DCE8EC' }
        : season === 'summer'
          ? { far: '#8BB88B', mid: '#6EAB69', near: '#84BE65' }
          : { far: '#9AC092', mid: '#7DB072', near: '#92C36E' };

  if (phase === 'night') {
    return {
      top: '#24304C',
      mid: '#34476B',
      horizon: '#536283',
      hillFar: '#394D63',
      hillMid: '#2F444F',
      hillNear: '#273C38',
      cloud: '#5A6A8C',
      celestial: '#FFF3C4',
      sunOpacity: 0,
      moonOpacity: 1,
      starsOpacity: 0.95,
      tint: 'rgba(26, 36, 62, 0.24)',
    };
  }
  if (phase === 'sunset') {
    return {
      top: '#756697',
      mid: '#D98972',
      horizon: '#F7C98E',
      hillFar: '#9D7B7C',
      hillMid: '#7E6B5C',
      hillNear: '#6B7E52',
      cloud: '#F9DAC1',
      celestial: '#FFE19E',
      sunOpacity: 0.95,
      moonOpacity: 0.18,
      starsOpacity: 0.22,
      tint: 'rgba(220, 128, 72, 0.12)',
    };
  }
  if (phase === 'golden') {
    return {
      top: isWet ? '#8DA3B5' : '#7DB4CE',
      mid: isWet ? '#C2CED4' : '#C9DFC7',
      horizon: isWet ? '#E4DFD3' : '#FCE4A8',
      hillFar: seasonHill.far,
      hillMid: seasonHill.mid,
      hillNear: seasonHill.near,
      cloud: isWet ? '#DCE3E6' : '#FFF7E4',
      celestial: '#FFD96B',
      sunOpacity: isWet ? 0.45 : 1,
      moonOpacity: 0,
      starsOpacity: 0,
      tint: 'rgba(246, 186, 84, 0.08)',
    };
  }
  // morning
  return {
    top: isWet ? '#93ABB8' : '#89C5DF',
    mid: isWet ? '#BACBD2' : '#BDE3EE',
    horizon: isWet ? '#E4E6E0' : '#FDF6E2',
    hillFar: seasonHill.far,
    hillMid: seasonHill.mid,
    hillNear: seasonHill.near,
    cloud: isWet ? '#DCE2E5' : '#FFFFFF',
    celestial: '#FFE27D',
    sunOpacity: isWet ? 0.4 : 1,
    moonOpacity: 0,
    starsOpacity: 0,
    tint: isWet ? 'rgba(92, 118, 138, 0.08)' : 'rgba(255, 248, 224, 0.04)',
  };
}

export function getWeatherEmoji(weather: WeatherType): string {
  switch (weather) {
    case 'rain':
      return '🌧️';
    case 'drizzle':
      return '🌦️';
    case 'breezy':
      return '🍃';
    case 'mist':
      return '🌫️';
    case 'clear':
    default:
      return '☀️';
  }
}

export function getWeatherLabel(weather: WeatherType): string {
  switch (weather) {
    case 'rain':
      return 'Rainy';
    case 'drizzle':
      return 'Drizzle';
    case 'breezy':
      return 'Breezy';
    case 'mist':
      return 'Misty';
    case 'clear':
    default:
      return 'Sunny';
  }
}

export function getSeasonEmoji(season: SeasonId): string {
  switch (season) {
    case 'spring':
      return '🌸';
    case 'summer':
      return '🌻';
    case 'autumn':
      return '🍂';
    case 'winter':
      return '❄️';
  }
}

export function getNextDayForecast(season: SeasonId, daySeed: number): { weather: WeatherType; label: string; icon: string } {
  const roll = Math.abs(Math.sin(daySeed * 12.9898) * 43758.5453) % 1;
  let weather: WeatherType = 'clear';
  if (season === 'spring') {
    if (roll < 0.25) weather = 'rain';
    else if (roll < 0.48) weather = 'drizzle';
    else if (roll < 0.72) weather = 'breezy';
    else weather = 'clear';
  } else if (season === 'autumn') {
    if (roll < 0.22) weather = 'mist';
    else if (roll < 0.44) weather = 'rain';
    else if (roll < 0.72) weather = 'breezy';
    else weather = 'clear';
  } else {
    if (roll < 0.16) weather = 'drizzle';
    else if (roll < 0.36) weather = 'breezy';
    else weather = 'clear';
  }
  return { weather, label: getWeatherLabel(weather), icon: getWeatherEmoji(weather) };
}
