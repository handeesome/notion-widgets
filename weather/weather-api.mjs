export const LOCATIONS = [
  {
    id: "shenzhen",
    displayName: "Shenzhen",
    latitude: 22.5431,
    longitude: 114.0579,
    caiyunCoordinates: "114.0630,22.5404",
  },
  {
    id: "ningbo",
    displayName: "Ningbo",
    latitude: 29.8683,
    longitude: 121.544,
    caiyunCoordinates: "121.5484,29.8657",
  },
];

export const TIMEZONE = "Asia/Shanghai";
export const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
export const MAX_CACHE_AGE_MS = 3 * 60 * 60 * 1000;

const localDate = new Intl.DateTimeFormat("en", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getForecastDate(now = Date.now()) {
  const parts = Object.fromEntries(localDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function isUsableWeather(weather, now = Date.now()) {
  const age = now - weather?.updatedAt;
  return Boolean(weather &&
    [weather.temperature, weather.high, weather.low, weather.updatedAt].every(Number.isFinite) &&
    weather.high >= weather.low &&
    typeof weather.forecastDate === "string" &&
    ["open-meteo", "caiyun"].includes(weather.source) &&
    age >= -REFRESH_INTERVAL_MS && age < MAX_CACHE_AGE_MS);
}

export async function requestWeatherJson(url, { timeoutMs = 5000, allowMissing = false, ...options } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (allowMissing && (response.status === 404 ||
      (response.ok && response.headers.get("Content-Type")?.includes("text/html")))) return null;
    if (!response.ok) throw new Error(`Weather request failed (${response.status})`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchOpenMeteo(location) {
  const params = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current: "temperature_2m,weather_code,is_day",
    daily: "temperature_2m_max,temperature_2m_min",
    timezone: TIMEZONE,
    forecast_days: 2,
  });
  const data = await requestWeatherJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  const updatedAt = Date.now();
  const forecastDate = getForecastDate(updatedAt);
  const index = data.daily?.time?.indexOf(forecastDate);
  const weather = {
    temperature: data.current?.temperature_2m,
    high: data.daily?.temperature_2m_max?.[index],
    low: data.daily?.temperature_2m_min?.[index],
    code: data.current?.weather_code,
    isDay: data.current?.is_day === 1,
    forecastDate,
    updatedAt,
    source: "open-meteo",
  };

  if (!isUsableWeather(weather, updatedAt)) throw new Error("Incomplete Open-Meteo weather data");
  return weather;
}
