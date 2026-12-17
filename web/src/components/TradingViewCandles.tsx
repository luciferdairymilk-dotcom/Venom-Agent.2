import React, { useEffect, useRef } from "react";
import { createChart, ColorType, type UTCTimestamp } from "lightweight-charts";
import type { Candle } from "../types/venom";

interface Props {
  candles: Candle[];
  supportLevel?: number;
  resistanceLevel?: number;
}

export const TradingViewCandles: React.FC<Props> = ({
  candles,
  supportLevel,
  resistanceLevel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "#090D15" },
        textColor: "#9AA7BD",
      },
      grid: {
        vertLines: { color: "#151E2E" },
        horzLines: { color: "#151E2E" },
      },
      width: el.clientWidth || 640,
      height: 340,
      timeScale: { timeVisible: true, secondsVisible: false, borderColor: "#1E283D" },
      rightPriceScale: { borderColor: "#1E283D" },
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
        color: "#FFB300",
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "Resistance",
      });
    }
    if (supportLevel && supportLevel > 0) {
      series.createPriceLine({
        price: supportLevel,
        color: "#2979FF",
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "Support",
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
  }, [candles, supportLevel, resistanceLevel]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        minHeight: "340px",
        borderRadius: "12px",
        overflow: "hidden",
        border: "1px solid var(--border-subtle)",
      }}
    />
  );
};
