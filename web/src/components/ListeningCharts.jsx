import { BarChart, LineChart, PieChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import React, { useEffect, useMemo, useRef } from "react";

import {
  PLATFORM_IDS,
  getPlatformDataUri,
  getPlatformMeta,
  getPlatformSvgHtml,
} from "./PlatformIcons";

echarts.use([BarChart, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

function getThemePalette(theme) {
  const isDark = theme === "dark";
  return {
    isDark,
    text: isDark ? "#ededeb" : "#141412",
    textMuted: isDark ? "#9fa39d" : "#5e5e57",
    splitLine: isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(0, 0, 0, 0.06)",
    axisLine: isDark ? "rgba(255, 255, 255, 0.14)" : "#dcdcd4",
    tooltipBg: isDark ? "#1a1e24" : "#ffffff",
    tooltipBorder: isDark ? "rgba(255, 255, 255, 0.12)" : "#e5e5de",
    emptyRing: isDark ? "rgba(255, 255, 255, 0.07)" : "#ecece6",
  };
}

function useEChartInstance(containerRef, option, theme) {
  const chartRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = instance;

    const ro = new ResizeObserver(() => {
      instance.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, [containerRef]);

  useEffect(() => {
    if (!chartRef.current || !option) return;
    chartRef.current.setOption(option, { notMerge: true });
  }, [option, theme]);
}

export function TrendChart({ days, chartMode = "bar", theme = "light" }) {
  const containerRef = useRef(null);

  const option = useMemo(() => {
    const palette = getThemePalette(theme);
    const list = Array.isArray(days) ? days : [];
    const xLabels = list.map((d) => (d.date ? d.date.slice(5) : ""));

    const legendData = PLATFORM_IDS.map((pid) => ({
      name: getPlatformMeta(pid).shortName,
      icon: `image://${getPlatformDataUri(pid)}`,
    }));

    const series = PLATFORM_IDS.map((pid, idx) => {
      const meta = getPlatformMeta(pid);
      const values = list.map((d) => Number(d[pid] || 0));
      const isTop = idx === PLATFORM_IDS.length - 1;

      if (chartMode === "line") {
        return {
          name: meta.shortName,
          type: "line",
          stack: "plays",
          smooth: 0.35,
          showSymbol: list.length <= 14,
          symbolSize: 5,
          lineStyle: { width: 2, color: meta.color },
          itemStyle: { color: meta.color },
          areaStyle: {
            color: meta.color,
            opacity: palette.isDark ? 0.18 : 0.14,
          },
          emphasis: { focus: "series" },
          data: values,
        };
      }

      return {
        name: meta.shortName,
        type: "bar",
        stack: "plays",
        barMaxWidth: list.length <= 10 ? 28 : list.length <= 16 ? 20 : 14,
        itemStyle: {
          color: meta.color,
          borderRadius: isTop ? [4, 4, 0, 0] : [0, 0, 0, 0],
        },
        emphasis: { focus: "series" },
        data: values,
      };
    });

    return {
      animationDuration: 360,
      tooltip: {
        trigger: "axis",
        axisPointer: {
          type: chartMode === "bar" ? "shadow" : "line",
        },
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        borderWidth: 1,
        padding: [10, 12],
        textStyle: {
          color: palette.text,
          fontSize: 12.5,
        },
        formatter(params) {
          if (!Array.isArray(params) || !params.length) return "";
          const dataIndex = params[0].dataIndex;
          const row = list[dataIndex] || {};
          const fullDate = row.date || params[0].axisValue;
          let total = 0;
          const rowsHtml = params
            .map((p, idx) => {
              const pid = PLATFORM_IDS[idx];
              const val = Number(p.value || 0);
              total += val;
              return `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:4px;">
                <span style="display:inline-flex;align-items:center;gap:6px;color:${palette.textMuted};">
                  ${getPlatformSvgHtml(pid, 14)}
                  <span>${getPlatformMeta(pid).name || p.seriesName}</span>
                </span>
                <strong style="font-variant-numeric:tabular-nums;color:${palette.text};">${val}</strong>
              </div>`;
            })
            .join("");

          return `<div style="min-width:158px;">
            <div style="display:flex;align-items:center;justify-content:space-between;font-weight:600;padding-bottom:6px;border-bottom:1px solid ${palette.splitLine};">
              <span>${fullDate}</span>
              <span style="font-variant-numeric:tabular-nums;">共 ${total} 次</span>
            </div>
            ${rowsHtml}
          </div>`;
        },
      },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 15,
        itemHeight: 15,
        itemGap: 14,
        textStyle: {
          color: palette.textMuted,
          fontSize: 12,
        },
        data: legendData,
      },
      grid: {
        top: 38,
        left: 8,
        right: 10,
        bottom: 4,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: xLabels,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 11,
          interval: list.length > 20 ? 3 : list.length > 10 ? 1 : 0,
        },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: palette.splitLine, type: "dashed" } },
        axisLabel: { color: palette.textMuted, fontSize: 11 },
      },
      series,
    };
  }, [days, chartMode, theme]);

  useEChartInstance(containerRef, option, theme);

  return <div ref={containerRef} className="h-[268px] w-full" />;
}

export function PlatformShareChart({ counts, theme = "light" }) {
  const containerRef = useRef(null);

  const option = useMemo(() => {
    const palette = getThemePalette(theme);
    const total = PLATFORM_IDS.reduce((sum, pid) => sum + Number(counts?.[pid] || 0), 0);

    const seriesData =
      total > 0
        ? PLATFORM_IDS.map((pid) => {
            const meta = getPlatformMeta(pid);
            return {
              name: meta.name,
              platformId: pid,
              value: Number(counts?.[pid] || 0),
              itemStyle: { color: meta.color },
            };
          }).filter((d) => d.value > 0)
        : [
            {
              name: "暂无数据",
              value: 1,
              itemStyle: { color: palette.emptyRing },
              tooltip: { show: false },
            },
          ];

    return {
      animationDuration: 360,
      tooltip: {
        trigger: "item",
        show: total > 0,
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        borderWidth: 1,
        padding: [8, 12],
        textStyle: { color: palette.text, fontSize: 12.5 },
        formatter(p) {
          const pid = p.data?.platformId;
          return `<div style="display:flex;align-items:center;gap:7px;">
            ${pid ? getPlatformSvgHtml(pid, 15) : ""}
            <span>${p.name}</span>
            <strong style="margin-left:6px;font-variant-numeric:tabular-nums;">${p.value} 次 (${p.percent}%)</strong>
          </div>`;
        },
      },
      series: [
        {
          name: "音源占比",
          type: "pie",
          radius: ["58%", "82%"],
          center: ["50%", "50%"],
          avoidLabelOverlap: true,
          padAngle: total > 0 ? 2 : 0,
          itemStyle: {
            borderRadius: 5,
          },
          label: {
            show: true,
            position: "center",
            formatter: () => `{val|${total}}\n{lbl|总播放}`,
            rich: {
              val: {
                fontSize: 22,
                fontWeight: 700,
                lineHeight: 28,
                color: palette.text,
              },
              lbl: {
                fontSize: 11.5,
                lineHeight: 16,
                color: palette.textMuted,
              },
            },
          },
          labelLine: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 4,
          },
          data: seriesData,
        },
      ],
    };
  }, [counts, theme]);

  useEChartInstance(containerRef, option, theme);

  return <div ref={containerRef} className="h-[196px] w-full" />;
}
