import React, { useEffect, useRef } from 'react';
import { createChart, ColorType, LineSeries, AreaSeries, CandlestickSeries, HistogramSeries } from 'lightweight-charts';

/**
 * Reusable Lightweight Charts wrapper.
 *
 * Props:
 *  - type: 'line' | 'area' | 'candlestick' | 'histogram'
 *  - data: array of { time, value } (or OHLCV for candlestick)
 *  - height: number (px)
 *  - options: chart-level options (merged with defaults)
 *  - seriesOptions: primary series options (merged with defaults)
 *  - additionalSeries: [{ type, data, options }] — overlay series
 *  - colors: legacy color shortcuts
 */
export default function LightweightChart({
  data,
  type = 'line',
  colors = {},
  height = 300,
  options = {},
  seriesOptions = {},
  additionalSeries = [],
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const primaryRef = useRef(null);

  // Helper: create a typed series (Lightweight Charts v5 API)
  function addSeries(chart, seriesType, opts) {
    if (seriesType === 'area')        return chart.addSeries(AreaSeries, opts);
    if (seriesType === 'candlestick') return chart.addSeries(CandlestickSeries, opts);
    if (seriesType === 'histogram')   return chart.addSeries(HistogramSeries, opts);
    return chart.addSeries(LineSeries, opts); // default: line
  }

  useEffect(() => {
    if (!containerRef.current) return;

    const defaultColors = {
      backgroundColor: 'transparent',
      textColor: '#64748B',
      lineColor: '#0A0A0A',
      areaTopColor: 'rgba(10,10,10,0.12)',
      areaBottomColor: 'rgba(10,10,10,0.0)',
      upColor: '#059669',
      downColor: '#DC2626',
      gridColor: 'rgba(0,0,0,0.06)',
      ...colors,
    };

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: defaultColors.backgroundColor },
        textColor: defaultColors.textColor,
        fontFamily: "'JetBrains Mono', monospace",
      },
      grid: {
        vertLines: { color: defaultColors.gridColor, style: 1 },
        horzLines: { color: defaultColors.gridColor, style: 1 },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false },
      width: containerRef.current.clientWidth,
      height,
      ...options,
    });
    chartRef.current = chart;

    // Build primary series opts
    let primaryOpts = {};
    if (type === 'area') {
      primaryOpts = {
        lineColor: defaultColors.lineColor,
        topColor: defaultColors.areaTopColor,
        bottomColor: defaultColors.areaBottomColor,
        lineWidth: 2,
        ...seriesOptions,
      };
    } else if (type === 'candlestick') {
      primaryOpts = {
        upColor: defaultColors.upColor,
        downColor: defaultColors.downColor,
        borderVisible: false,
        wickUpColor: defaultColors.upColor,
        wickDownColor: defaultColors.downColor,
        ...seriesOptions,
      };
    } else if (type === 'histogram') {
      primaryOpts = { color: defaultColors.lineColor, ...seriesOptions };
    } else {
      primaryOpts = { color: defaultColors.lineColor, lineWidth: 2, ...seriesOptions };
    }

    const primary = addSeries(chart, type, primaryOpts);
    primaryRef.current = primary;
    if (data?.length) primary.setData(data);

    // Overlay series
    additionalSeries.forEach(({ type: aType = 'line', data: aData, options: aOpts = {} }) => {
      const s = addSeries(chart, aType, aOpts);
      if (aData?.length) s.setData(aData);
    });

    chart.timeScale().fitContent();

    const resizeObserver = new ResizeObserver(entries => {
      if (!chartRef.current) return;
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) chartRef.current.applyOptions({ width: w });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      primaryRef.current = null;
    };
  // Re-run when chart config changes (not data — handled separately)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, height]);

  // Reactively update primary series data
  useEffect(() => {
    if (primaryRef.current && data?.length) {
      primaryRef.current.setData(data);
      chartRef.current?.timeScale().fitContent();
    }
  }, [data]);

  return <div ref={containerRef} style={{ width: '100%', height: `${height}px`, overflow: 'hidden' }} />;
}
