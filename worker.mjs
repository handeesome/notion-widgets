import {
  LOCATIONS, MAX_CACHE_AGE_MS, REFRESH_INTERVAL_MS, fetchOpenMeteo,
  getForecastDate, isUsableWeather, requestWeatherJson,
} from "./weather/weather-api.mjs";

const WEATHER_API_PATH = "/widgets/weather/api/";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(WEATHER_API_PATH)) return env.ASSETS.fetch(request);
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET" } });
    }

    const location = LOCATIONS.find(({ id }) => url.pathname === WEATHER_API_PATH + id);
    if (!location) return new Response(null, { status: 404 });

    url.search = "";
    const cacheKey = new Request(url);
    const cache = caches.default;
    const cachedResponse = await cache.match(cacheKey).catch(() => undefined);
    const cached = await cachedResponse?.json().catch(() => undefined);
    const hasTodayCache = isUsableWeather(cached) && cached.forecastDate === getForecastDate();
    if (hasTodayCache && Date.now() - cached.updatedAt < REFRESH_INTERVAL_MS) {
      return weatherResponse(cached);
    }

    try {
      const weather = await getWeather(location, env.CAIYUN_WEATHER_TOKEN);
      const cacheResponse = Response.json(weather, {
        headers: { "Cache-Control": `public, max-age=${MAX_CACHE_AGE_MS / 1000}` },
      });
      ctx.waitUntil(cache.put(cacheKey, cacheResponse).catch(() => {}));
      return weatherResponse(weather);
    } catch {
      if (hasTodayCache && isUsableWeather(cached) && cached.forecastDate === getForecastDate()) {
        return weatherResponse({ ...cached, stale: true });
      }
      return Response.json({ error: "Weather unavailable" }, {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      });
    }
  },
};

function weatherResponse(weather) {
  return Response.json(weather, { headers: { "Cache-Control": "no-store" } });
}

async function getWeather(location, token) {
  if (token) {
    try {
      return await fetchCaiyun(location, token);
    } catch {
      console.warn(`Caiyun weather unavailable for ${location.id}. Trying Open-Meteo.`);
    }
  }
  return fetchOpenMeteo(location);
}

async function fetchCaiyun(location, token) {
  const endpoint = `https://api.caiyunapp.com/v2.6/${encodeURIComponent(token)}/${location.caiyunCoordinates}/weather?dailysteps=2&hourlysteps=1&unit=metric`;
  // Workers supports manual redirect handling. The JSON helper rejects 3xx responses.
  const data = await requestWeatherJson(endpoint, { redirect: "manual" });
  if (data.status !== "ok") throw new Error("Caiyun weather request failed");

  const updatedAt = Date.now();
  const forecastDate = getForecastDate(updatedAt);
  const current = data.result?.realtime;
  const daily = data.result?.daily?.temperature?.find(({ date }) => date?.slice(0, 10) === forecastDate);
  const weather = {
    temperature: current?.temperature,
    high: daily?.max,
    low: daily?.min,
    code: current?.skycon,
    isDay: !current?.skycon?.endsWith("_NIGHT"),
    forecastDate,
    updatedAt,
    source: "caiyun",
  };

  if (!isUsableWeather(weather, updatedAt)) throw new Error("Incomplete Caiyun weather data");
  return weather;
}
