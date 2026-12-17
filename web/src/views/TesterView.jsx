import {
  Button,
  Field,
  Input,
  Label,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Tab,
  TabGroup,
  TabList,
  TabPanel,
  TabPanels,
} from "@headlessui/react";
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Music2,
  Play,
  Search,
  XCircle,
} from "lucide-react";
import React, { useMemo, useState } from "react";

import {
  PLATFORM_IDS,
  PlatformIcon,
  getPlatformMeta,
} from "../components/PlatformIcons";
import { apiRequest } from "../lib/api";

const BASE_QUALITIES = ["128k", "320k", "flac", "flac24bit", "hires", "atmos", "master"];

export function TesterView({ appState, onNotify }) {
  const sources = appState?.sources || [];
  const activeSource = sources.find((s) => s.id === appState.activeSourceId) || sources[0] || null;

  const [channel, setChannel] = useState("wy");
  const [sourceId, setSourceId] = useState("");
  const [query, setQuery] = useState("周杰伦");
  const [quality, setQuality] = useState("320k");
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const selectedSource = useMemo(() => {
    if (sourceId) return sources.find((s) => s.id === sourceId) || activeSource;
    return activeSource;
  }, [sourceId, sources, activeSource]);

  const qualityOptions = useMemo(() => {
    const detected = selectedSource?.detectedPlatforms?.[channel]?.qualities;
    if (Array.isArray(detected) && detected.length) {
      return detected;
    }
    return BASE_QUALITIES;
  }, [selectedSource, channel]);

  function handleChannelChange(nextChannel) {
    setChannel(nextChannel);
    const detected = selectedSource?.detectedPlatforms?.[nextChannel]?.qualities;
    if (Array.isArray(detected) && detected.length && !detected.includes(quality)) {
      setQuality(detected.includes("320k") ? "320k" : detected[0]);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setRunning(true);
    setReport(null);
    try {
      const res = await apiRequest("/admin/api/test", {
        method: "POST",
        body: JSON.stringify({
          channel,
          query: query.trim() || "周杰伦",
          quality,
          sourceId: sourceId || undefined,
        }),
      });
      setReport(res);
    } catch (err) {
      setErrorMsg(err.message);
      onNotify(err.message, "error");
    } finally {
      setRunning(false);
    }
  }

  const selectedPlatformMeta = getPlatformMeta(channel);

  return (
    <div className="space-y-5">
      {/* Test Configuration Form */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Activity className="h-5 w-5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
          <div>
            <h2 className="text-[15.5px] font-bold text-[var(--text)]">在线契约自检 & 音频试听</h2>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              按 Mireo Open Source API v1 流程依次验证：L1 曲目搜索 → 音频直链解析 → HTTP Range 206 拖拽支持 → L2 歌词拉取。
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
          {/* Channel Listbox with Official Platform Icons */}
          <Field className="md:col-span-3">
            <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
              测试频道
            </Label>
            <Listbox value={channel} onChange={handleChannelChange}>
              <div className="relative">
                <ListboxButton className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-left text-[13.5px] font-medium text-[var(--text)] outline-none transition focus:border-[var(--accent)]">
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <PlatformIcon id={channel} size={17} />
                    <span className="truncate">{selectedPlatformMeta.name}</span>
                    <span className="font-mono text-[11.5px] text-[var(--text-tertiary)]">
                      ({channel})
                    </span>
                  </span>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.8} />
                </ListboxButton>
                <ListboxOptions className="absolute z-30 mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-float)] outline-none">
                  {PLATFORM_IDS.map((pid) => {
                    const meta = getPlatformMeta(pid);
                    return (
                      <ListboxOption
                        key={pid}
                        value={pid}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--text)] data-[focus]:bg-[var(--surface-subtle)]"
                      >
                        {({ selected }) => (
                          <>
                            <span className="inline-flex items-center gap-2.5">
                              <PlatformIcon id={pid} size={17} />
                              <span>{meta.name}</span>
                              <span className="font-mono text-[11px] text-[var(--text-tertiary)]">
                                {pid}
                              </span>
                            </span>
                            {selected ? (
                              <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2} />
                            ) : null}
                          </>
                        )}
                      </ListboxOption>
                    );
                  })}
                </ListboxOptions>
              </div>
            </Listbox>
          </Field>

          {/* Search Query */}
          <Field className="md:col-span-3">
            <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
              搜索关键词
            </Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-tertiary)]"
                strokeWidth={1.8}
              />
              <Input
                type="text"
                required
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="周杰伦 / 晴天"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pl-9 pr-3 text-[13.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
              />
            </div>
          </Field>

          {/* Quality Listbox */}
          <Field className="md:col-span-2">
            <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
              请求音质
            </Label>
            <Listbox value={quality} onChange={setQuality}>
              <div className="relative">
                <ListboxButton className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-left font-mono text-[13px] font-medium text-[var(--text)] outline-none transition focus:border-[var(--accent)]">
                  <span>{quality}</span>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.8} />
                </ListboxButton>
                <ListboxOptions className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-float)] outline-none">
                  {qualityOptions.map((q) => (
                    <ListboxOption
                      key={q}
                      value={q}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-1.5 font-mono text-[12.5px] text-[var(--text)] data-[focus]:bg-[var(--surface-subtle)]"
                    >
                      {({ selected }) => (
                        <>
                          <span>{q}</span>
                          {selected ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={2} />
                          ) : null}
                        </>
                      )}
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </div>
            </Listbox>
          </Field>

          {/* Target Source Listbox */}
          <Field className="md:col-span-2">
            <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
              目标音源
            </Label>
            <Listbox value={sourceId} onChange={setSourceId}>
              <div className="relative">
                <ListboxButton className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text)] outline-none transition focus:border-[var(--accent)]">
                  <span className="truncate">
                    {sourceId
                      ? selectedSource?.name || "指定音源"
                      : activeSource
                        ? `默认 (${activeSource.name})`
                        : "未配置音源"}
                  </span>
                  <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.8} />
                </ListboxButton>
                <ListboxOptions className="absolute z-30 mt-1.5 max-h-60 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-float)] outline-none">
                  <ListboxOption
                    value=""
                    className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-[12.5px] font-medium text-[var(--text)] data-[focus]:bg-[var(--surface-subtle)]"
                  >
                    {({ selected }) => (
                      <>
                        <span className="truncate">跟随当前启用音源</span>
                        {selected ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={2} />
                        ) : null}
                      </>
                    )}
                  </ListboxOption>
                  {sources.map((s) => (
                    <ListboxOption
                      key={s.id}
                      value={s.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-[12.5px] font-medium text-[var(--text)] data-[focus]:bg-[var(--surface-subtle)]"
                    >
                      {({ selected }) => (
                        <>
                          <span className="truncate">{s.name}</span>
                          {selected ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={2} />
                          ) : null}
                        </>
                      )}
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </div>
            </Listbox>
          </Field>

          <div className="md:col-span-2">
            <Button
              type="submit"
              disabled={running || sources.length === 0}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[13.5px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Play className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>{running ? "检测中..." : "运行检测"}</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Running Status */}
      {running ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-[13.5px] text-[var(--text-secondary)] shadow-[var(--shadow-card)]">
          正在依次执行搜歌 → 取流 → Range 206 → 歌词拉取检测...
        </div>
      ) : null}

      {/* Error Message */}
      {errorMsg ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--err)]/30 bg-[var(--err-soft)] px-4 py-3 text-[13px] font-medium text-[var(--err)]">
          <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Report Result */}
      {report ? (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <TabGroup>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <PlatformIcon id={report.channel} size={20} />
                <h3 className="text-[15px] font-bold text-[var(--text)]">
                  {getPlatformMeta(report.channel).name} · 自检报告
                </h3>
                <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
                  音源：{report.sourceName}
                </span>
              </div>

              <TabList className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
                {["步骤详情", "原始 JSON"].map((lbl) => (
                  <Tab
                    key={lbl}
                    className="cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] outline-none transition data-[selected]:bg-[var(--surface)] data-[selected]:text-[var(--text)] data-[selected]:shadow-xs"
                  >
                    {lbl}
                  </Tab>
                ))}
              </TabList>
            </div>

            <TabPanels>
              <TabPanel className="space-y-4 outline-none">
                <div className="space-y-2.5">
                  {(report.steps || []).map((st, idx) => (
                    <div
                      key={`${st.name}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        {st.ok ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]"
                            strokeWidth={2}
                          />
                        ) : (
                          <XCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--err)]"
                            strokeWidth={2}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-[var(--text)]">
                              {st.name}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.2 text-[11px] font-semibold ${
                                st.ok
                                  ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                                  : "bg-[var(--err-soft)] text-[var(--err)]"
                              }`}
                            >
                              {st.ok ? "PASS" : "FAIL"}
                            </span>
                          </div>
                          <p className="mt-0.5 break-all text-[12.5px] text-[var(--text-secondary)]">
                            {st.detail}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[12px] tabular-nums text-[var(--text-tertiary)]">
                        {st.ms} ms
                      </span>
                    </div>
                  ))}
                </div>

                {report.stream?.url ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text)]">
                        <Music2 className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.9} />
                        <span>
                          {report.sampleTrack
                            ? `${report.sampleTrack.title} - ${report.sampleTrack.artist}`
                            : "音频试听"}
                        </span>
                      </div>
                      <span className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                        {report.stream.quality} · {report.stream.fileExtension} ({report.stream.mimeType})
                      </span>
                    </div>
                    <audio controls src={report.stream.url} className="w-full" />
                  </div>
                ) : null}
              </TabPanel>

              <TabPanel className="outline-none">
                <pre className="max-h-[420px] overflow-auto rounded-xl border border-[var(--border)] bg-[var(--code-bg)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--text)]">
                  {JSON.stringify(report, null, 2)}
                </pre>
              </TabPanel>
            </TabPanels>
          </TabGroup>
        </section>
      ) : null}
    </div>
  );
}
