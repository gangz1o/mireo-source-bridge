import { Button, Tab, TabGroup, TabList } from "@headlessui/react";
import {
  Activity,
  BarChart2,
  CalendarDays,
  Clock,
  Headphones,
  Radio,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import React, { Suspense, lazy, useMemo, useState } from "react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  PLATFORM_IDS,
  PlatformIcon,
  getPlatformMeta,
} from "../components/PlatformIcons";
import { formatRelativeTime } from "../lib/api";

const TrendChart = lazy(() =>
  import("../components/ListeningCharts").then((m) => ({ default: m.TrendChart }))
);
const PlatformShareChart = lazy(() =>
  import("../components/ListeningCharts").then((m) => ({ default: m.PlatformShareChart }))
);

const RANGE_OPTIONS = [
  { label: "7 天", days: 7 },
  { label: "14 天", days: 14 },
  { label: "30 天", days: 30 },
];

const SHARE_PERIODS = [
  { label: "近 7 天", key: "last7Days" },
  { label: "近 30 天", key: "last30Days" },
  { label: "历史累计", key: "allTime" },
];

export function OverviewView({
  appState,
  stats,
  statsLoading,
  theme,
  onRefreshStats,
  onResetStats,
  onNavigate,
}) {
  const [rangeIdx, setRangeIdx] = useState(1); // default 14 days
  const [chartTypeIdx, setChartTypeIdx] = useState(0); // 0=bar, 1=line
  const [sharePeriodIdx, setSharePeriodIdx] = useState(1); // default last30Days
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const activeSource = appState?.sources?.find((s) => s.id === appState.activeSourceId);
  const activeChannels = appState?.activeChannels || [];

  const summary = stats?.summary || {
    today: 0,
    last7Days: 0,
    last30Days: 0,
    allTime: 0,
    scrobbles30Days: 0,
    scrobblesAllTime: 0,
    byChannel: {
      today: { wy: 0, tx: 0, kw: 0, kg: 0 },
      last7Days: { wy: 0, tx: 0, kw: 0, kg: 0 },
      last30Days: { wy: 0, tx: 0, kw: 0, kg: 0 },
      allTime: { wy: 0, tx: 0, kw: 0, kg: 0 },
    },
  };

  const selectedDays = RANGE_OPTIONS[rangeIdx]?.days || 14;
  const slicedDays = useMemo(() => {
    const all = Array.isArray(stats?.days) ? stats.days : [];
    return all.slice(-selectedDays);
  }, [stats, selectedDays]);

  const sharePeriodKey = SHARE_PERIODS[sharePeriodIdx]?.key || "last30Days";
  const shareCounts = summary.byChannel?.[sharePeriodKey] || { wy: 0, tx: 0, kw: 0, kg: 0 };
  const shareTotal = PLATFORM_IDS.reduce((sum, pid) => sum + Number(shareCounts[pid] || 0), 0);

  const avg7 = (summary.last7Days / 7).toFixed(1);
  const recentPlays = Array.isArray(stats?.recentPlays) ? stats.recentPlays : [];

  async function handleClearConfirm() {
    setClearing(true);
    try {
      await onResetStats();
      setConfirmClearOpen(false);
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Service Connection Summary Strip */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[16px] font-bold text-[var(--text)]">
                {appState?.service?.name || "Mireo 聚合音源"}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  activeSource
                    ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                    : "bg-[var(--err-soft)] text-[var(--err)]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    activeSource ? "bg-[var(--ok)]" : "bg-[var(--err)]"
                  }`}
                />
                {activeSource ? "服务运行正常" : "待导入音源"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-[var(--text-secondary)]">
              <span>
                接入地址：
                <code className="ml-1 rounded bg-[var(--code-bg)] px-1.5 py-0.5 text-[12px] text-[var(--text)]">
                  {appState?.mireoConfig?.baseURL || "-"}
                </code>
              </span>
              <span>
                当前音源：
                <strong className="ml-1 font-semibold text-[var(--text)]">
                  {activeSource ? activeSource.name : "尚未配置"}
                </strong>
              </span>
              <span className="inline-flex flex-wrap items-center gap-2">
                <span>已启用频道：</span>
                {activeChannels.length ? (
                  activeChannels.map((ch) => (
                    <span
                      key={ch.id}
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--text)]"
                    >
                      <PlatformIcon id={ch.id} size={15} />
                      <span>{ch.displayName}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-[var(--err)]">无可用频道</span>
                )}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!activeSource ? (
              <Button
                type="button"
                onClick={() => onNavigate("import")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                <span>立即导入音源</span>
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => onNavigate("tester")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
              >
                <Activity className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                <span>一键自检</span>
              </Button>
            )}
            <Button
              type="button"
              disabled={statsLoading}
              onClick={onRefreshStats}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] ${
                  statsLoading ? "animate-spin" : ""
                }`}
                strokeWidth={1.85}
              />
              <span>刷新数据</span>
            </Button>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Today */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <Headphones className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
              <span>今日听歌</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
              {stats?.today || "今日"}
            </span>
          </div>
          <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight tabular-nums text-[var(--text)]">
            {summary.today}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--text-secondary)]">
            {PLATFORM_IDS.map((pid) => (
              <span key={pid} className="inline-flex items-center gap-1 tabular-nums">
                <PlatformIcon id={pid} size={13} />
                <span>{summary.byChannel?.today?.[pid] || 0}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Card 2: Last 7 Days */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <CalendarDays className="h-4 w-4 shrink-0 text-[#1677FF]" strokeWidth={1.85} />
              <span>近 7 日听歌</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">日均 {avg7} 次</span>
          </div>
          <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight tabular-nums text-[var(--text)]">
            {summary.last7Days}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--text-secondary)]">
            {PLATFORM_IDS.map((pid) => (
              <span key={pid} className="inline-flex items-center gap-1 tabular-nums">
                <PlatformIcon id={pid} size={13} />
                <span>{summary.byChannel?.last7Days?.[pid] || 0}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Card 3: All Time / 30d */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <TrendingUp className="h-4 w-4 shrink-0 text-[#FF8A00]" strokeWidth={1.85} />
              <span>累计听歌</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
              近 30 天 {summary.last30Days} 次
            </span>
          </div>
          <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight tabular-nums text-[var(--text)]">
            {summary.allTime}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
            <span>L3 Scrobble 上报</span>
            <span className="font-semibold tabular-nums text-[var(--text)]">
              {summary.scrobblesAllTime || 0} 次
            </span>
          </div>
        </div>

        {/* Card 4: Channels & Sources */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <Radio className="h-4 w-4 shrink-0 text-[#E60026]" strokeWidth={1.85} />
              <span>活跃频道与音源</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
              {appState?.sources?.length || 0} 个已配置
            </span>
          </div>
          <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight tabular-nums text-[var(--text)]">
            {activeChannels.length}
            <span className="ml-1.5 text-[13px] font-medium text-[var(--text-tertiary)]">/ 4 频道</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            {PLATFORM_IDS.map((pid) => {
              const enabled = activeChannels.some((c) => c.id === pid);
              return (
                <span
                  key={pid}
                  title={`${getPlatformMeta(pid).name}${enabled ? "（已启用）" : "（未启用）"}`}
                  className={`inline-flex items-center gap-1 text-[11.5px] ${
                    enabled ? "opacity-100" : "opacity-30 grayscale"
                  }`}
                >
                  <PlatformIcon id={pid} size={15} />
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* ECharts Analytics Row */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Daily Listening Trend Chart */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-[15px] font-bold text-[var(--text)]">
                <BarChart2 className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                <span>每日听歌趋势</span>
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                按日期与音乐源频道统计，保留最近 30 天记录（{stats?.timezone || "Asia/Shanghai"}）
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <TabGroup selectedIndex={chartTypeIdx} onChange={setChartTypeIdx}>
                <TabList className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
                  {["柱状图", "面积图"].map((lbl) => (
                    <Tab
                      key={lbl}
                      className="cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] outline-none transition data-[selected]:bg-[var(--surface)] data-[selected]:text-[var(--text)] data-[selected]:shadow-xs"
                    >
                      {lbl}
                    </Tab>
                  ))}
                </TabList>
              </TabGroup>

              <TabGroup selectedIndex={rangeIdx} onChange={setRangeIdx}>
                <TabList className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
                  {RANGE_OPTIONS.map((opt) => (
                    <Tab
                      key={opt.days}
                      className="cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] outline-none transition data-[selected]:bg-[var(--surface)] data-[selected]:text-[var(--text)] data-[selected]:shadow-xs"
                    >
                      {opt.label}
                    </Tab>
                  ))}
                </TabList>
              </TabGroup>
            </div>
          </div>

          <Suspense
            fallback={
              <div className="flex h-[268px] items-center justify-center text-[12.5px] text-[var(--text-tertiary)]">
                加载图表中...
              </div>
            }
          >
            <TrendChart
              days={slicedDays}
              chartMode={chartTypeIdx === 0 ? "bar" : "line"}
              theme={theme}
            />
          </Suspense>
        </div>

        {/* Platform Distribution Donut Chart */}
        <div className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] xl:col-span-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[var(--text)]">音源占比</h3>
            <TabGroup selectedIndex={sharePeriodIdx} onChange={setSharePeriodIdx}>
              <TabList className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
                {SHARE_PERIODS.map((p) => (
                  <Tab
                    key={p.key}
                    className="cursor-pointer rounded-md px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)] outline-none transition data-[selected]:bg-[var(--surface)] data-[selected]:text-[var(--text)] data-[selected]:shadow-xs"
                  >
                    {p.label}
                  </Tab>
                ))}
              </TabList>
            </TabGroup>
          </div>

          <Suspense
            fallback={
              <div className="flex h-[196px] items-center justify-center text-[12.5px] text-[var(--text-tertiary)]">
                加载图表中...
              </div>
            }
          >
            <PlatformShareChart counts={shareCounts} theme={theme} />
          </Suspense>

          <div className="mt-2 space-y-2.5 border-t border-[var(--border)] pt-3">
            {PLATFORM_IDS.map((pid) => {
              const meta = getPlatformMeta(pid);
              const count = Number(shareCounts[pid] || 0);
              const pct = shareTotal > 0 ? Math.round((count / shareTotal) * 100) : 0;
              return (
                <div key={pid} className="space-y-1">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="inline-flex items-center gap-2 font-medium text-[var(--text)]">
                      <PlatformIcon id={pid} size={15} />
                      <span>{meta.name}</span>
                    </span>
                    <span className="tabular-nums text-[var(--text-secondary)]">
                      <strong className="font-semibold text-[var(--text)]">{count}</strong> 次 ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Listening Overview */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-[var(--text)]">
              <Clock className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
              <span>最近播放概览</span>
            </h3>
            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
              实时记录每次成功解析音频直链（/stream）或 Mireo L3 Scrobble 上报的播放记录
            </p>
          </div>

          {recentPlays.length > 0 || summary.allTime > 0 ? (
            <Button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--err)]/30 bg-transparent px-3 py-1.5 text-[12px] font-medium text-[var(--err)] transition hover:bg-[var(--err-soft)]"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
              <span>清空统计</span>
            </Button>
          ) : null}
        </div>

        {recentPlays.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] py-10 text-center">
            <Headphones
              className="mx-auto h-7 w-7 text-[var(--text-tertiary)]"
              strokeWidth={1.6}
            />
            <p className="mt-2.5 text-[13.5px] font-medium text-[var(--text-secondary)]">
              暂无听歌记录
            </p>
            <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
              使用 Mireo 客户端播放歌曲后，这里将自动呈现每日听歌趋势与最近播放曲目。
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11.5px] font-semibold text-[var(--text-tertiary)]">
                  <th className="py-2.5 pr-4">频道</th>
                  <th className="py-2.5 pr-4">曲目 / ID</th>
                  <th className="py-2.5 pr-4">音质</th>
                  <th className="py-2.5 pr-4">来源</th>
                  <th className="py-2.5 text-right">时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {recentPlays.slice(0, 12).map((item) => {
                  const meta = getPlatformMeta(item.channel);
                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg)]/55">
                      <td className="whitespace-nowrap py-2.5 pr-4">
                        <span className="inline-flex items-center gap-2 font-medium text-[var(--text)]">
                          <PlatformIcon id={item.channel} size={16} />
                          <span>{meta.shortName || meta.name}</span>
                        </span>
                      </td>
                      <td className="max-w-[320px] py-2.5 pr-4">
                        <div className="truncate font-medium text-[var(--text)]">
                          {item.title ? item.title : `Track #${item.trackId}`}
                        </div>
                        <div className="truncate text-[11.5px] text-[var(--text-tertiary)]">
                          {item.artist ? `${item.artist} · ` : ""}
                          <span className="font-mono">{item.trackId}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-4">
                        <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[11.5px] font-medium text-[var(--text-secondary)]">
                          {item.quality || "-"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-[12px] text-[var(--text-secondary)]">
                        {item.scrobbled
                          ? "L3 Scrobble"
                          : item.source === "scrobble"
                            ? "L3 Scrobble"
                            : "播放解析"}
                      </td>
                      <td className="whitespace-nowrap py-2.5 text-right text-[12px] tabular-nums text-[var(--text-tertiary)]">
                        {formatRelativeTime(item.at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={handleClearConfirm}
        loading={clearing}
        title="清空所有听歌统计数据？"
        description="该操作将清空近 30 天每日听歌趋势、累计听歌次数、L3 Scrobble 计数及最近播放记录，且无法恢复。"
        confirmLabel="确认清空"
      />
    </div>
  );
}
