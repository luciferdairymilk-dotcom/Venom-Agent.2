import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { MarketAnalysisSnapshot, ScannerTelemetrySnapshot, TimeframeCode } from "../types/venom";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();
const backendApiBaseUrl = (import.meta.env.VITE_VENOM_API_BASE_URL || "").trim().replace(/\/$/, "");

export const isSupabaseConfigured =
  supabaseUrl.startsWith("https://") && supabaseAnonKey.length > 20;

export const isBackendApiConfigured =
  backendApiBaseUrl.startsWith("https://") || backendApiBaseUrl.startsWith("http://");

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function explainEvidenceServerSide(
  snapshot: MarketAnalysisSnapshot,
  accessToken: string | null,
): Promise<{ narrative: string; sourceLabel: string }> {
  if (isBackendApiConfigured) {
    const resp = await fetch(`${backendApiBaseUrl}/api/v1/intelligence/explain`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({
        instrument: snapshot.instrument,
        timeframe: snapshot.timeframe,
        direction: snapshot.direction,
        strength: snapshot.strength,
        trendDirection: snapshot.trendDirection,
        patterns: snapshot.candlestickPatterns,
        structureTags: snapshot.marketStructureTags,
        atr14: snapshot.atr14,
        rsi14: snapshot.rsi14,
        bodyToRangeRatio: snapshot.bodyToRangeRatio,
        htfConfluence: snapshot.htfConfluence,
      }),
    });
    if (!resp.ok) {
      throw new Error(`Server-side Gemini endpoint returned HTTP ${resp.status}`);
    }
    const json = await resp.json();
    return {
      narrative: json.narrative,
      sourceLabel: `Server-Side Gemini API (${json.model || "gemini"})`,
    };
  }

  const stance =
    snapshot.direction === "WAIT"
      ? `Signal stance is ${snapshot.direction} (${snapshot.strength}) because structural confluence (${snapshot.structureScore}/100) does not clear actionable entry thresholds.`
      : `Signal stance is ${snapshot.direction} (${snapshot.strength}) with ${snapshot.structureScore}/100 structural confluence.`;

  const narrative = [
    stance,
    `• Structure: ${snapshot.trendDirection} (${snapshot.marketStructureTags.join(", ")})`,
    `• Candle Geometry: ${snapshot.candlestickPatterns.join(", ")} | Body ${(snapshot.bodyToRangeRatio * 100).toFixed(0)}%, Upper Wick ${(snapshot.upperWickRatio * 100).toFixed(0)}%, Lower Wick ${(snapshot.lowerWickRatio * 100).toFixed(0)}%`,
    `• Volatility & Momentum: ATR(14) ${snapshot.atr14.toFixed(5)} (${snapshot.volatilityRegime}) | RSI(14) ${snapshot.rsi14} | ${snapshot.htfConfluence} | ${snapshot.historicalMatches} historical pattern matches.`,
    `Disclosure: Structural score reflects mathematical alignment only, not a proven win probability.`,
  ].join("\n");

  return {
    narrative,
    sourceLabel: "Local Evidence Formatter (Configure VITE_VENOM_API_BASE_URL for live Server-Side Gemini)",
  };
}

export async function fetchAdminScannerStatus(
  accessToken: string | null,
): Promise<ScannerTelemetrySnapshot> {
  if (!isBackendApiConfigured) {
    throw new Error("Backend scanner API URL (VITE_VENOM_API_BASE_URL) is not configured.");
  }
  const resp = await fetch(`${backendApiBaseUrl}/api/v1/admin/scanner/status`, {
    headers: {
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || `Scanner status returned HTTP ${resp.status}`);
  }
  return resp.json();
}

export async function adminScannerCommand(
  action: "pause" | "resume" | "scan-now" | "config",
  accessToken: string | null,
  body?: { activeInstruments?: string[]; activeTimeframes?: TimeframeCode[]; scanIntervalSeconds?: number },
): Promise<Record<string, unknown>> {
  if (!isBackendApiConfigured) {
    throw new Error("Backend scanner API URL (VITE_VENOM_API_BASE_URL) is not configured.");
  }
  const resp = await fetch(`${backendApiBaseUrl}/api/v1/admin/scanner/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : "{}",
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || `Scanner ${action} failed (HTTP ${resp.status})`);
  }
  return resp.json();
}
