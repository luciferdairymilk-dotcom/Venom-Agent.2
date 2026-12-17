/**
 * VENOM AGENT — Dynamic Provider-Independent Market Discovery & Authorized Data Adapter
 *
 * Guarantees:
 * - Never fabricates market prices or fake OTC feeds.
 * - Dynamically discovers supported instruments from configured providers.
 * - Strictly isolates FOREX and OTC (never falls back to Forex for OTC).
 * - Enforces rate limiting, exponential retry/backoff, OHLC integrity, min history, and freshness.
 */

export const SUPPORTED_FOREX_PAIRS = [
  "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD",
  "USD/CHF", "NZD/USD", "EUR/GBP", "EUR/JPY", "GBP/JPY",
  "AUD/JPY", "EUR/AUD", "GBP/AUD", "USD/SGD", "EUR/CHF",
  "CAD/JPY", "CHF/JPY", "NZD/JPY", "GBP/CAD", "EUR/CAD",
];

const discoveryCache = new Map();
let lastProviderCallAtMs = 0;

export function clearDiscoveryCache() {
  discoveryCache.clear();
}

export function timeframeSeconds(tf) {
  if (tf === "1m") return 60;
  if (tf === "5m") return 300;
  if (tf === "15m") return 900;
  if (tf === "1h") return 3600;
  throw new Error(`Unsupported timeframe: ${tf}`);
}

export function defaultMinHistoryForTimeframe(tf) {
  if (tf === "1m") return 55;
  return 24;
}

export function defaultMaxStaleSeconds(tf, env = process.env) {
  if (tf === "1m") return Math.max(120, Number(env.M1_MAX_STALE_SECONDS || 300));
  if (tf === "5m") return Math.max(300, Number(env.M5_MAX_STALE_SECONDS || 900));
  if (tf === "15m") return Math.max(900, Number(env.M15_MAX_STALE_SECONDS || 2700));
  return Math.max(3600, Number(env.H1_MAX_STALE_SECONDS || 7200));
}

export function validateCandleSeries(
  candles,
  timeframe,
  nowMsOrOptions = Date.now(),
) {
  const opts =
    typeof nowMsOrOptions === "number"
      ? { nowMs: nowMsOrOptions }
      : (nowMsOrOptions || {});
  const nowMs = opts.nowMs ?? Date.now();
  const minBars = opts.minBars ?? 1;
  const maxStaleSec = opts.maxStaleSeconds ?? defaultMaxStaleSeconds(timeframe);

  if (!Array.isArray(candles) || candles.length === 0) {
    return { status: "DATA_UNAVAILABLE", reason: "Empty candle series from provider." };
  }

  const stepSec = timeframeSeconds(timeframe);
  const seen = new Set();

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (
      !c ||
      typeof c.time !== "number" ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close)
    ) {
      return { status: "PROVIDER_ERROR", reason: "Malformed candle numeric values." };
    }
    if (seen.has(c.time)) {
      return { status: "PROVIDER_ERROR", reason: "Duplicate candle timestamp detected." };
    }
    seen.add(c.time);

    if (c.high < c.low || c.open < c.low || c.open > c.high || c.close < c.low || c.close > c.high) {
      return { status: "PROVIDER_ERROR", reason: "Invalid OHLC bounds detected." };
    }
    if (i > 0 && c.time - candles[i - 1].time > stepSec * 4) {
      return { status: "PROVIDER_ERROR", reason: "Excessive candle gap / missing candles detected." };
    }
  }

  if (candles.length < minBars) {
    return {
      status: "INSUFFICIENT_HISTORY",
      reason: `Received ${candles.length} candles; minimum ${minBars} closed ${timeframe} bars required.`,
    };
  }

  const latest = candles[candles.length - 1];
  const ageSec = Math.floor(nowMs / 1000) - latest.time;
  if (ageSec > maxStaleSec) {
    return {
      status: "STALE",
      reason: `Latest ${timeframe} candle is ${ageSec}s old (exceeds ${maxStaleSec}s freshness threshold).`,
    };
  }

  return { status: "VALID", reason: "OK", ageSec: Math.max(0, ageSec) };
}

function mapTwelveDataInterval(tf) {
  if (tf === "1m") return "1min";
  if (tf === "5m") return "5min";
  if (tf === "15m") return "15min";
  return "1h";
}

function mapAlphaVantageInterval(tf) {
  if (tf === "1m") return "1min";
  if (tf === "5m") return "5min";
  if (tf === "15m") return "15min";
  return "60min";
}

async function applyRateLimit(env = process.env) {
  const minSpacingMs = Math.max(0, Number(env.PROVIDER_RATE_LIMIT_MS || 0));
  if (minSpacingMs <= 0) return;
  const elapsed = Date.now() - lastProviderCallAtMs;
  if (elapsed < minSpacingMs) {
    await new Promise((r) => setTimeout(r, minSpacingMs - elapsed));
  }
  lastProviderCallAtMs = Date.now();
}

async function fetchWithRetry(
  url,
  { fetchImpl = fetch, retries = 2, timeoutMs = 8000, env = process.env } = {},
) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    await applyRateLimit(env);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetchImpl(url, { signal: controller.signal });
      clearTimeout(timer);
      if (resp.ok) return resp;
      if (resp.status === 429 && attempt < retries) {
        const retryAfter = Number(resp.headers?.get?.("retry-after") || 1);
        await new Promise((r) => setTimeout(r, Math.min(5000, Math.max(300, retryAfter * 1000))));
        lastErr = new Error("HTTP 429 Rate Limited");
        continue;
      }
      lastErr = new Error(`HTTP ${resp.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 250 * 2 ** attempt));
    }
  }
  throw lastErr || new Error("Network request failed.");
}

export function getConfiguredProviderSummary(env = process.env) {
  const otcConfigured = Boolean((env.OTC_PROVIDER_URL || "").trim());
  const otc = otcConfigured
    ? { providerCode: "AUTHORIZED_OTC", status: "ACTIVE", configured: true }
    : { providerCode: "OTC_NOT_CONFIGURED", status: "DATA_UNAVAILABLE", configured: false };

  let forex = { providerCode: "NOT_CONFIGURED", status: "NOT_CONFIGURED", configured: false };
  if ((env.TWELVE_DATA_API_KEY || "").trim()) {
    forex = { providerCode: "TWELVE_DATA", status: "ACTIVE", configured: true };
  } else if ((env.ALPHA_VANTAGE_API_KEY || "").trim()) {
    forex = { providerCode: "ALPHA_VANTAGE", status: "ACTIVE", configured: true };
  } else if ((env.MARKET_DATA_PROXY_URL || "").trim()) {
    forex = { providerCode: "AUTHORIZED_PROXY", status: "ACTIVE", configured: true };
  }

  return {
    ...forex,
    forex,
    otc,
  };
}

/**
 * Dynamically discovers genuinely supported FOREX and OTC instruments from configured providers.
 * Never invents fake OTC feeds or returns unsupported pairs.
 */
export async function discoverSupportedMarkets({
  env = process.env,
  fetchImpl = fetch,
  forceRefresh = false,
} = {}) {
  const twelveKey = (env.TWELVE_DATA_API_KEY || "").trim();
  const alphaKey = (env.ALPHA_VANTAGE_API_KEY || "").trim();
  const proxyUrl = (env.MARKET_DATA_PROXY_URL || "").trim();
  const otcUrl = (env.OTC_PROVIDER_URL || "").trim();

  const cacheKey = `${Boolean(twelveKey)}:${Boolean(alphaKey)}:${proxyUrl}:${otcUrl}`;
  const cacheTtlMs = Math.max(5_000, Number(env.DISCOVERY_CACHE_TTL_MS || 900_000));
  const cached = discoveryCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.cachedAtMs < cacheTtlMs) {
    return cached.value;
  }

  let forexResult = {
    assetClass: "FOREX",
    providerCode: "NOT_CONFIGURED",
    status: "NOT_CONFIGURED",
    instruments: [],
    discoveredCount: 0,
    reason: "No authorized Forex market data provider configured.",
  };

  if (twelveKey) {
    try {
      const resp = await fetchWithRetry(
        `https://api.twelvedata.com/forex_pairs?apikey=${encodeURIComponent(twelveKey)}`,
        { fetchImpl, env },
      );
      const data = await resp.json();
      const rows = Array.isArray(data?.data) ? data.data : [];
      if (rows.length === 0) {
        throw new Error(data?.message || "Empty forex_pairs response from Twelve Data.");
      }
      const maxPairs = Math.max(1, Number(env.MAX_DISCOVERED_PAIRS || 20));
      const groupRank = { Major: 0, Minor: 1, Exotic: 2, "Exotic-Cross": 3 };
      const g10 = new Set(["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD"]);
      const sortedRows = [...rows]
        .filter((r) => String(r?.symbol || "").includes("/"))
        .sort((a, b) => {
          const ga = groupRank[a.currency_group] ?? 4;
          const gb = groupRank[b.currency_group] ?? 4;
          if (ga !== gb) return ga - gb;
          const [aBase, aQuote] = String(a.symbol).split("/");
          const [bBase, bQuote] = String(b.symbol).split("/");
          const aG10 = g10.has(aBase) && g10.has(aQuote) ? 0 : 1;
          const bG10 = g10.has(bBase) && g10.has(bQuote) ? 0 : 1;
          if (aG10 !== bG10) return aG10 - bG10;
          return String(a.symbol).localeCompare(String(b.symbol));
        });

      const symbols = Array.from(
        new Set(sortedRows.map((r) => String(r.symbol).trim())),
      ).slice(0, maxPairs);

      forexResult = {
        assetClass: "FOREX",
        providerCode: "TWELVE_DATA",
        status: "ACTIVE",
        instruments: symbols,
        discoveredCount: symbols.length,
        totalProviderCatalogCount: rows.length,
        reason: `Discovered ${symbols.length} prioritized Major/Minor Forex pairs from Twelve Data catalog (${rows.length} total available).`,
      };
    } catch (err) {
      forexResult = {
        assetClass: "FOREX",
        providerCode: "TWELVE_DATA",
        status: "PROVIDER_ERROR",
        instruments: [],
        discoveredCount: 0,
        reason: err instanceof Error ? err.message : "Twelve Data market discovery failed.",
      };
    }
  } else if (proxyUrl) {
    try {
      const resp = await fetchWithRetry(
        `${proxyUrl.replace(/\/$/, "")}/markets?assetClass=FOREX`,
        { fetchImpl, env },
      );
      const data = await resp.json();
      const list = Array.isArray(data?.instruments)
        ? data.instruments
            .map((item) => (typeof item === "string" ? item : item?.symbol || item?.instrument || ""))
            .filter(Boolean)
        : [];
      forexResult = {
        assetClass: "FOREX",
        providerCode: data?.providerCode || "AUTHORIZED_PROXY",
        status: list.length > 0 ? "ACTIVE" : "DATA_UNAVAILABLE",
        instruments: Array.from(new Set(list)),
        discoveredCount: Array.from(new Set(list)).length,
        reason:
          list.length > 0
            ? `Discovered ${Array.from(new Set(list)).length} Forex instruments from authorized proxy.`
            : "Authorized proxy returned 0 Forex instruments.",
      };
    } catch (err) {
      forexResult = {
        assetClass: "FOREX",
        providerCode: "AUTHORIZED_PROXY",
        status: "PROVIDER_ERROR",
        instruments: [],
        discoveredCount: 0,
        reason: err instanceof Error ? err.message : "Authorized proxy market discovery failed.",
      };
    }
  } else if (alphaKey) {
    const explicit = String(env.ALPHA_VANTAGE_FX_PAIRS || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.includes("/"));
    forexResult = {
      assetClass: "FOREX",
      providerCode: "ALPHA_VANTAGE",
      status: explicit.length > 0 ? "ACTIVE" : "DATA_UNAVAILABLE",
      instruments: explicit,
      discoveredCount: explicit.length,
      reason:
        explicit.length > 0
          ? `Using ${explicit.length} operator-configured Alpha Vantage FX pairs (Alpha Vantage provides no /forex_pairs catalog API).`
          : "Alpha Vantage has no symbol discovery API; set ALPHA_VANTAGE_FX_PAIRS or use Twelve Data / Authorized Proxy.",
    };
  }

  // Strictly separated OTC discovery (NEVER falls back to Forex providers)
  let otcResult = {
    assetClass: "OTC",
    providerCode: "OTC_NOT_CONFIGURED",
    status: "DATA_UNAVAILABLE",
    instruments: [],
    discoveredCount: 0,
    reason: "No separate authorized Quotex/broker OTC data provider configured (DATA_UNAVAILABLE).",
  };

  if (otcUrl) {
    try {
      const resp = await fetchWithRetry(
        `${otcUrl.replace(/\/$/, "")}/markets?assetClass=OTC`,
        { fetchImpl, env },
      );
      const data = await resp.json();
      const list = Array.isArray(data?.instruments)
        ? data.instruments
            .map((item) => (typeof item === "string" ? item : item?.symbol || item?.instrument || ""))
            .filter(Boolean)
        : [];
      otcResult = {
        assetClass: "OTC",
        providerCode: data?.providerCode || "AUTHORIZED_OTC",
        status: list.length > 0 ? "ACTIVE" : "DATA_UNAVAILABLE",
        instruments: Array.from(new Set(list)),
        discoveredCount: Array.from(new Set(list)).length,
        reason:
          list.length > 0
            ? `Discovered ${Array.from(new Set(list)).length} OTC instruments from separate authorized OTC provider.`
            : "Authorized OTC provider returned 0 OTC instruments.",
      };
    } catch (err) {
      otcResult = {
        assetClass: "OTC",
        providerCode: "AUTHORIZED_OTC",
        status: "PROVIDER_ERROR",
        instruments: [],
        discoveredCount: 0,
        reason: err instanceof Error ? err.message : "Authorized OTC market discovery failed.",
      };
    }
  }

  const combined = {
    discoveredAtUtc: new Date().toISOString(),
    forex: forexResult,
    otc: otcResult,
    totalDiscoveredCount: forexResult.discoveredCount + otcResult.discoveredCount,
  };

  discoveryCache.set(cacheKey, { cachedAtMs: Date.now(), value: combined });
  return combined;
}

/**
 * Fetches authorized OHLC candles. Never falls back to simulated data
 * and strictly isolates FOREX from OTC.
 */
export async function fetchAuthorizedCandles({
  instrument,
  assetClass = "FOREX",
  timeframe = "1m",
  outputSize = 90,
  minBars = defaultMinHistoryForTimeframe(timeframe),
  env = process.env,
  fetchImpl = fetch,
}) {
  // 0. Strict OTC isolation — NEVER leak Forex providers into OTC
  if (assetClass === "OTC") {
    const otcUrl = (env.OTC_PROVIDER_URL || "").trim();
    if (!otcUrl) {
      return {
        status: "DATA_UNAVAILABLE",
        providerCode: "OTC_NOT_CONFIGURED",
        reason: "OTC DATA SOURCE NOT CONFIGURED. Standard Forex feeds are strictly isolated from broker OTC.",
        candles: [],
        marketDataTimestampUtc: null,
        ageSec: null,
      };
    }
    try {
      const url = `${otcUrl.replace(/\/$/, "")}/candles?instrument=${encodeURIComponent(instrument)}&assetClass=OTC&timeframe=${encodeURIComponent(timeframe)}&limit=${outputSize}`;
      const resp = await fetchWithRetry(url, { fetchImpl, env });
      const data = await resp.json();
      const candles = Array.isArray(data?.candles) ? data.candles : [];
      const integrity = validateCandleSeries(candles, timeframe, {
        minBars,
        maxStaleSeconds: defaultMaxStaleSeconds(timeframe, env),
      });
      if (integrity.status !== "VALID") {
        return {
          status: integrity.status,
          providerCode: data?.providerCode || "AUTHORIZED_OTC",
          reason: integrity.reason,
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
      return {
        status: "VALID",
        providerCode: data?.providerCode || "AUTHORIZED_OTC",
        reason: "Authorized OTC OHLC feed verified.",
        candles,
        marketDataTimestampUtc: new Date(candles[candles.length - 1].time * 1000).toISOString(),
        ageSec: integrity.ageSec,
      };
    } catch (err) {
      return {
        status: "PROVIDER_ERROR",
        providerCode: "AUTHORIZED_OTC",
        reason: err instanceof Error ? err.message : "Authorized OTC feed failed.",
        candles: [],
        marketDataTimestampUtc: null,
        ageSec: null,
      };
    }
  }

  // FOREX path only
  const twelveKey = (env.TWELVE_DATA_API_KEY || "").trim();
  const alphaKey = (env.ALPHA_VANTAGE_API_KEY || "").trim();
  const proxyUrl = (env.MARKET_DATA_PROXY_URL || "").trim();

  if (!twelveKey && !alphaKey && !proxyUrl) {
    return {
      status: "DATA_UNAVAILABLE",
      providerCode: "NOT_CONFIGURED",
      reason: "No authorized market data provider API key configured on backend (TWELVE_DATA_API_KEY / ALPHA_VANTAGE_API_KEY / MARKET_DATA_PROXY_URL).",
      candles: [],
      marketDataTimestampUtc: null,
      ageSec: null,
    };
  }

  // 1. Authorized Twelve Data FX REST API
  if (twelveKey) {
    try {
      const interval = mapTwelveDataInterval(timeframe);
      const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(instrument)}&interval=${encodeURIComponent(interval)}&outputsize=${outputSize}&timezone=UTC&apikey=${encodeURIComponent(twelveKey)}`;
      const resp = await fetchWithRetry(url, { fetchImpl, env });
      const data = await resp.json();
      if (data?.status === "error" || !Array.isArray(data?.values)) {
        const msg = data?.message || "Twelve Data returned invalid payload.";
        if (/symbol|not found|unsupported|invalid/i.test(msg)) {
          return {
            status: "UNSUPPORTED_INSTRUMENT",
            providerCode: "TWELVE_DATA",
            reason: msg,
            candles: [],
            marketDataTimestampUtc: null,
            ageSec: null,
          };
        }
        throw new Error(msg);
      }
      const candles = data.values
        .map((v) => ({
          time: Math.floor(new Date(`${v.datetime.replace(" ", "T")}Z`).getTime() / 1000),
          open: Number(v.open),
          high: Number(v.high),
          low: Number(v.low),
          close: Number(v.close),
          volume: Number(v.volume || 0),
        }))
        .sort((a, b) => a.time - b.time);

      const integrity = validateCandleSeries(candles, timeframe, {
        minBars,
        maxStaleSeconds: defaultMaxStaleSeconds(timeframe, env),
      });
      if (integrity.status !== "VALID") {
        return {
          status: integrity.status,
          providerCode: "TWELVE_DATA",
          reason: integrity.reason,
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
      return {
        status: "VALID",
        providerCode: "TWELVE_DATA",
        reason: "Authorized Twelve Data OHLC feed verified.",
        candles,
        marketDataTimestampUtc: new Date(candles[candles.length - 1].time * 1000).toISOString(),
        ageSec: integrity.ageSec,
      };
    } catch (err) {
      if (!alphaKey && !proxyUrl) {
        return {
          status: "PROVIDER_ERROR",
          providerCode: "TWELVE_DATA",
          reason: err instanceof Error ? err.message : "Twelve Data fetch failed.",
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
    }
  }

  // 2. Authorized Alpha Vantage FX_INTRADAY Failover
  if (alphaKey && instrument.includes("/")) {
    try {
      const [fromSym, toSym] = instrument.split("/");
      const interval = mapAlphaVantageInterval(timeframe);
      const url = `https://www.alphavantage.co/query?function=FX_INTRADAY&from_symbol=${encodeURIComponent(fromSym)}&to_symbol=${encodeURIComponent(toSym)}&interval=${encodeURIComponent(interval)}&outputsize=compact&apikey=${encodeURIComponent(alphaKey)}`;
      const resp = await fetchWithRetry(url, { fetchImpl, env });
      const data = await resp.json();
      const seriesKey = `Time Series FX (${interval})`;
      const series = data?.[seriesKey];
      if (!series || typeof series !== "object") {
        throw new Error(data?.Note || data?.["Error Message"] || "Alpha Vantage series missing.");
      }
      const candles = Object.entries(series)
        .map(([dt, vals]) => ({
          time: Math.floor(new Date(`${dt.replace(" ", "T")}Z`).getTime() / 1000),
          open: Number(vals["1. open"]),
          high: Number(vals["2. high"]),
          low: Number(vals["3. low"]),
          close: Number(vals["4. close"]),
          volume: 0,
        }))
        .sort((a, b) => a.time - b.time)
        .slice(-outputSize);

      const integrity = validateCandleSeries(candles, timeframe, {
        minBars,
        maxStaleSeconds: defaultMaxStaleSeconds(timeframe, env),
      });
      if (integrity.status !== "VALID") {
        return {
          status: integrity.status,
          providerCode: "ALPHA_VANTAGE",
          reason: integrity.reason,
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
      return {
        status: "VALID",
        providerCode: "ALPHA_VANTAGE",
        reason: "Authorized Alpha Vantage FX feed verified.",
        candles,
        marketDataTimestampUtc: new Date(candles[candles.length - 1].time * 1000).toISOString(),
        ageSec: integrity.ageSec,
      };
    } catch (err) {
      if (!proxyUrl) {
        return {
          status: "PROVIDER_ERROR",
          providerCode: "ALPHA_VANTAGE",
          reason: err instanceof Error ? err.message : "Alpha Vantage fetch failed.",
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
    }
  }

  // 3. Authorized Custom Forex Market Data Proxy
  if (proxyUrl) {
    try {
      const url = `${proxyUrl.replace(/\/$/, "")}/candles?instrument=${encodeURIComponent(instrument)}&assetClass=FOREX&timeframe=${encodeURIComponent(timeframe)}&limit=${outputSize}`;
      const resp = await fetchWithRetry(url, { fetchImpl, env });
      if (resp.status === 404) {
        return {
          status: "UNSUPPORTED_INSTRUMENT",
          providerCode: "AUTHORIZED_PROXY",
          reason: `Instrument ${instrument} is not supported by proxy.`,
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
      const data = await resp.json();
      if (data?.status === "UNSUPPORTED_INSTRUMENT") {
        return {
          status: "UNSUPPORTED_INSTRUMENT",
          providerCode: data?.providerCode || "AUTHORIZED_PROXY",
          reason: data?.reason || `Instrument ${instrument} unsupported.`,
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
      const candles = Array.isArray(data?.candles) ? data.candles : [];
      const integrity = validateCandleSeries(candles, timeframe, {
        minBars,
        maxStaleSeconds: defaultMaxStaleSeconds(timeframe, env),
      });
      if (integrity.status !== "VALID") {
        return {
          status: integrity.status,
          providerCode: data?.providerCode || "AUTHORIZED_PROXY",
          reason: integrity.reason,
          candles: [],
          marketDataTimestampUtc: null,
          ageSec: null,
        };
      }
      return {
        status: "VALID",
        providerCode: data?.providerCode || "AUTHORIZED_PROXY",
        reason: "Authorized market proxy OHLC feed verified.",
        candles,
        marketDataTimestampUtc: new Date(candles[candles.length - 1].time * 1000).toISOString(),
        ageSec: integrity.ageSec,
      };
    } catch (err) {
      return {
        status: "PROVIDER_ERROR",
        providerCode: "AUTHORIZED_PROXY",
        reason: err instanceof Error ? err.message : "Proxy fetch failed.",
        candles: [],
        marketDataTimestampUtc: null,
        ageSec: null,
      };
    }
  }

  return {
    status: "DATA_UNAVAILABLE",
    providerCode: "NOT_CONFIGURED",
    reason: "Authorized data source unavailable for requested instrument/asset class.",
    candles: [],
    marketDataTimestampUtc: null,
    ageSec: null,
  };
}
