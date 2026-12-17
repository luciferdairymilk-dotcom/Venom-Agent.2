import React, { useEffect, useRef } from "react";
import { createChart, ColorType, type UTCTimestamp } from "lightweight-charts";
import type { Candle } from "../types/venom";

interface Props {
  candles: Candle[];
  supportLevel?: number;
  resistanceLevel?: number;
  height?: number;
}

export const TradingViewCandles: React.FC<Props> = ({
  candles,
  supportLevel,
  resistanceLevel,
  height = 350,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "#06090F" },
        textColor: "#92A0B8",
      },
      grid: {
        vertLines: { color: "#111927" },
        horzLines: { color: "#111927" },
      },
      crosshair: {
        vertLine: { color: "#2979FF", width: 1, style: 2 },
        horzLine: { color: "#2979FF", width: 1, style: 2 },
      },
      width: el.clientWidth || 640,
      height,
      timeScale: { timeVisible: true, secondsVisible: false, borderColor: "#1A2334" },
      rightPriceScale: { borderColor: "#1A2334" },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#00E676",
      downColor: "#FF4D6A",
      borderUpColor: "#00E676",
      borderDownColor: "#FF4D6A",
      wickUpColor: "#00E676",
      wickDownColor: "#FF4D6A",
    });

    series.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );

    if (resistanceLevel && resistanceLevel > 0) {
      series.createPriceLine({
        price: resistanceLevel,
        color: "#F59E0B",
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "RES",
      });
    }
    if (supportLevel && supportLevel > 0) {
      series.createPriceLine({
        price: supportLevel,
        color: "#2979FF",
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "SUP",
      });
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => {
      if (el) chart.applyOptions({ width: el.clientWidth });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [candles, supportLevel, resistanceLevel, height]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        minHeight: `${height}px`,
        borderRadius: "8px",
        overflow: "hidden",
        border: "1px solid var(--border-subtle)",
      }}
    />
  );
};
