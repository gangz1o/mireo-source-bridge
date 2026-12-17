import {
  Button,
  Description,
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
  Field,
  Input,
  Label,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Switch,
  Tab,
  TabGroup,
  TabList,
  TabPanel,
  TabPanels,
  Textarea,
} from "@headlessui/react";
import {
  Check,
  ChevronDown,
  ChevronsUpDown,
  FileCode2,
  Globe,
  Info,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from "lucide-react";
import React, { useState } from "react";

import {
  PLATFORM_CATEGORIES,
  PLATFORM_IDS,
  PlatformIcon,
  getPlatformMeta,
  listRegisteredPlatforms,
} from "../components/PlatformIcons";
import { apiRequest } from "../lib/api";

const HTTP_METHODS = ["GET", "POST"];

export function ImportView({ appState, onReloadState, onNotify, onNavigate }) {
  const isEdge = appState?.runtime && appState.runtime !== "node-docker";

  // LX .js state
  const [lxUrl, setLxUrl] = useState("");
  const [lxName, setLxName] = useState("");
  const [lxScript, setLxScript] = useState("");
  const [lxActivate, setLxActivate] = useState(true);
  const [lxSubmitting, setLxSubmitting] = useState(false);

  // HTTP template state
  const [httpName, setHttpName] = useState("");
  const [httpMethod, setHttpMethod] = useState("GET");
  const [httpApiKey, setHttpApiKey] = useState("");
  const [httpUrl, setHttpUrl] = useState("");
  const [httpUrlPath, setHttpUrlPath] = useState("url");
  const [httpCodePath, setHttpCodePath] = useState("code");
  const [httpCodeVal, setHttpCodeVal] = useState("200");
  const [httpQualities, setHttpQualities] = useState("128k,320k,flac");
  const [httpPlatforms, setHttpPlatforms] = useState(["wy", "tx", "kw", "kg"]);
  const [httpPlatformMap, setHttpPlatformMap] = useState(
    '{"wy":"wy","tx":"tx","kw":"kw","kg":"kg"}'
  );
  const [httpHeaders, setHttpHeaders] = useState("{}");
  const [httpBody, setHttpBody] = useState("");
  const [httpActivate, setHttpActivate] = useState(true);
  const [httpSubmitting, setHttpSubmitting] = useState(false);
  const [aliasProbe, setAliasProbe] = useState("");

  async function handleLxFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setLxScript(text);
    if (!lxName.trim()) {
      setLxName(file.name.replace(/\.js$/i, ""));
    }
    onNotify(`已读取本地文件：${file.name}`);
  }

  async function handleLxSubmit(e) {
    e.preventDefault();
    setLxSubmitting(true);
    try {
      const res = await apiRequest("/admin/api/sources/import-lx", {
        method: "POST",
        body: JSON.stringify({
          sourceUrl: lxUrl.trim() || null,
          script: lxScript,
          name: lxName.trim() || null,
          activate: lxActivate,
        }),
      });
      const plats = Object.keys(res.source?.detectedPlatforms || {}).join(", ");
      onNotify(`导入成功：${res.source?.name}（识别平台：${plats}）`);
      setLxUrl("");
      setLxName("");
      setLxScript("");
      await onReloadState();
      onNavigate("sources");
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setLxSubmitting(false);
    }
  }

  function applyPreset(kind) {
    if (kind === "cit") {
      setHttpName("CIT 聚合音源");
      setHttpMethod("GET");
      setHttpUrl(
        "https://anime.xisb.cn/api/lx/url?platform={platform}&id={id}&quality={quality}&key={key}"
      );
      setHttpUrlPath("url");
      setHttpCodePath("code");
      setHttpCodeVal("200");
      setHttpQualities("128k,320k,flac,hires,master");
      setHttpPlatformMap('{"wy":"wy","tx":"tx","kw":"kw","kg":"kg"}');
      setHttpHeaders("{}");
      setHttpBody("");
    } else if (kind === "meting") {
      setHttpName("Meting 音乐接口");
      setHttpMethod("GET");
      setHttpUrl("https://your-meting-host/api?server={platform}&type=url&id={id}");
      setHttpUrlPath("url");
      setHttpCodePath("");
      setHttpCodeVal("");
      setHttpQualities("128k,320k,flac");
      setHttpPlatformMap('{"wy":"netease","tx":"tencent","kw":"kuwo","kg":"kugou"}');
      setHttpHeaders("{}");
      setHttpBody("");
    } else if (kind === "plain") {
      setHttpName("纯文本直链接口");
      setHttpMethod("GET");
      setHttpUrl("https://your-api.example.com/url/{platform}/{id}/{quality}");
      setHttpUrlPath("$text");
      setHttpCodePath("");
      setHttpCodeVal("");
      setHttpQualities("128k,320k,flac");
      setHttpPlatformMap('{"wy":"wy","tx":"tx","kw":"kw","kg":"kg"}');
      setHttpHeaders('{"Authorization":"Bearer {key}"}');
      setHttpBody("");
    }
    onNotify("已填充快捷模板");
  }

  function toggleHttpPlatform(pid, enabled) {
    setHttpPlatforms((prev) =>
      enabled
        ? PLATFORM_IDS.filter((id) => id === pid || prev.includes(id))
        : prev.filter((id) => id !== pid)
    );
  }

  async function handleHttpSubmit(e) {
    e.preventDefault();
    let headersObj = {};
    let platformMapObj = {};
    try {
      headersObj = JSON.parse(httpHeaders || "{}");
      platformMapObj = JSON.parse(httpPlatformMap || "{}");
    } catch {
      onNotify("请求头或平台映射不是合法的 JSON 格式", "error");
      return;
    }

    if (!httpPlatforms.length) {
      onNotify("请至少选择一个支持平台", "error");
      return;
    }

    const qualities = httpQualities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setHttpSubmitting(true);
    try {
      const res = await apiRequest("/admin/api/sources/import-http", {
        method: "POST",
        body: JSON.stringify({
          name: httpName.trim(),
          method: httpMethod,
          url: httpUrl.trim(),
          apiKey: httpApiKey.trim(),
          responseUrlPath: httpUrlPath.trim(),
          successCodePath: httpCodePath.trim(),
          successCodeValue: httpCodeVal.trim(),
          platforms: httpPlatforms,
          qualities,
          headers: headersObj,
          platformMap: platformMapObj,
          body: httpBody,
          activate: httpActivate,
        }),
      });
      onNotify(`已保存 HTTP 音源：${res.source?.name}`);
      await onReloadState();
      onNavigate("sources");
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setHttpSubmitting(false);
    }
  }

  const probeResult = aliasProbe.trim() ? getPlatformMeta(aliasProbe.trim()) : null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
      <TabGroup>
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--text)]">导入并转换新音源</h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              自动将洛雪 .js 自定义音源或通用 REST 取流接口转换为标准的 Mireo Open Source API v1 音源。
            </p>
          </div>

          <TabList className="inline-flex shrink-0 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
            <Tab className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)] outline-none transition data-[selected]:bg-[var(--surface)] data-[selected]:text-[var(--text)] data-[selected]:shadow-xs">
              <FileCode2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
              <span>洛雪 .js 音源（推荐）</span>
            </Tab>
            <Tab className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)] outline-none transition data-[selected]:bg-[var(--surface)] data-[selected]:text-[var(--text)] data-[selected]:shadow-xs">
              <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
              <span>通用 HTTP 取流模板</span>
            </Tab>
          </TabList>
        </div>

        <TabPanels className="mt-5">
          {/* Panel 1: LX .js */}
          <TabPanel className="outline-none">
            <form onSubmit={handleLxSubmit} className="space-y-4">
              {isEdge ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--text-secondary)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                  <span>
                    当前为边缘函数运行时（{appState.runtime}），将自动静态解析常见洛雪 .js（如 CIT 等）为原生 HTTP 模板；若脚本含复杂加密混淆，推荐使用 Docker 自托管版。
                  </span>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    洛雪 .js 音源直链（支持带 ?key= 参数）
                  </Label>
                  <Input
                    type="url"
                    value={lxUrl}
                    onChange={(e) => setLxUrl(e.target.value)}
                    placeholder="https://music.qingjiucx.com/plugin/cit-lx-cn.js?key=..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[13.5px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)]"
                  />
                  <Description className="mt-1.5 text-[12px] text-[var(--text-tertiary)]">
                    填写直链后点击导入，服务端会自动拉取并识别支持的音乐平台与音质列表。
                  </Description>
                </Field>

                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    自定义名称（可选，留空自动读取脚本 @name）
                  </Label>
                  <Input
                    type="text"
                    value={lxName}
                    onChange={(e) => setLxName(e.target.value)}
                    placeholder="例如：CIT 音源 (国内)"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[13.5px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)]"
                  />
                </Field>
              </div>

              <Field>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <Label className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    或者直接粘贴 / 上传本地 .js 文件
                  </Label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]">
                    <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.85} />
                    <span>选择本地 .js 文件</span>
                    <input
                      type="file"
                      accept=".js,text/javascript,application/javascript"
                      onChange={handleLxFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
                <Textarea
                  rows={6}
                  value={lxScript}
                  onChange={(e) => setLxScript(e.target.value)}
                  placeholder="如果填写了上方直链，这里可以留空；也可以直接粘贴洛雪音源完整 JS 代码..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 font-mono text-[12px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)]"
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Field className="flex items-center gap-2.5">
                  <Switch
                    checked={lxActivate}
                    onChange={setLxActivate}
                    className="group relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
                  >
                    <span className="inline-block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-[18px]" />
                  </Switch>
                  <Label className="cursor-pointer text-[13px] font-medium text-[var(--text-secondary)]">
                    导入验证通过后立即设为当前启用音源
                  </Label>
                </Field>

                <Button
                  type="submit"
                  disabled={lxSubmitting}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                  <span>{lxSubmitting ? "解析验证中..." : "解析并导入 .js 音源"}</span>
                </Button>
              </div>
            </form>
          </TabPanel>

          {/* Panel 2: HTTP Template */}
          <TabPanel className="outline-none">
            <form onSubmit={handleHttpSubmit} className="space-y-4">
              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-medium text-[var(--text-tertiary)]">快捷预设：</span>
                <Button
                  type="button"
                  onClick={() => applyPreset("cit")}
                  className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
                >
                  CIT 取流模板
                </Button>
                <Button
                  type="button"
                  onClick={() => applyPreset("meting")}
                  className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
                >
                  Meting 风格模板
                </Button>
                <Button
                  type="button"
                  onClick={() => applyPreset("plain")}
                  className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
                >
                  纯文本直链模板
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    音源名称
                  </Label>
                  <Input
                    type="text"
                    required
                    value={httpName}
                    onChange={(e) => setHttpName(e.target.value)}
                    placeholder="我的 HTTP 音源"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[13.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </Field>

                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    请求方法
                  </Label>
                  <Listbox value={httpMethod} onChange={setHttpMethod}>
                    <div className="relative">
                      <ListboxButton className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-left text-[13.5px] font-medium text-[var(--text)] outline-none transition focus:border-[var(--accent)]">
                        <span>{httpMethod}</span>
                        <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.8} />
                      </ListboxButton>
                      <ListboxOptions className="absolute z-30 mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-float)] outline-none">
                        {HTTP_METHODS.map((m) => (
                          <ListboxOption
                            key={m}
                            value={m}
                            className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-1.5 text-[13px] font-medium text-[var(--text)] data-[focus]:bg-[var(--surface-subtle)]"
                          >
                            {({ selected }) => (
                              <>
                                <span>{m}</span>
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

                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    API Key（对应 {"{key}"}，仅存服务端）
                  </Label>
                  <Input
                    type="text"
                    value={httpApiKey}
                    onChange={(e) => setHttpApiKey(e.target.value)}
                    placeholder="可选，如 cit_xxx"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[13.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </Field>
              </div>

              <Field>
                <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                  取流 URL 模板（支持占位符 {"{platform}"}、{"{id}"}、{"{quality}"}、{"{key}"}）
                </Label>
                <Input
                  type="url"
                  required
                  value={httpUrl}
                  onChange={(e) => setHttpUrl(e.target.value)}
                  placeholder="https://anime.xisb.cn/api/lx/url?platform={platform}&id={id}&quality={quality}&key={key}"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    响应音频 URL 路径（纯文本填 $text）
                  </Label>
                  <Input
                    type="text"
                    value={httpUrlPath}
                    onChange={(e) => setHttpUrlPath(e.target.value)}
                    placeholder="url 或 data.url 或 $text"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </Field>

                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    成功码字段路径（可选）
                  </Label>
                  <Input
                    type="text"
                    value={httpCodePath}
                    onChange={(e) => setHttpCodePath(e.target.value)}
                    placeholder="例如 code"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </Field>

                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    成功码期望值（可选）
                  </Label>
                  <Input
                    type="text"
                    value={httpCodeVal}
                    onChange={(e) => setHttpCodeVal(e.target.value)}
                    placeholder="例如 200"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field>
                  <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    支持音质（逗号分隔）
                  </Label>
                  <Input
                    type="text"
                    value={httpQualities}
                    onChange={(e) => setHttpQualities(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </Field>

                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                    支持音乐平台
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {PLATFORM_IDS.map((pid) => {
                      const checked = httpPlatforms.includes(pid);
                      const meta = getPlatformMeta(pid);
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                        >
                          <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text)]">
                            <PlatformIcon id={pid} size={16} />
                            <span>{meta.shortName}</span>
                          </span>
                          <Switch
                            checked={checked}
                            onChange={(val) => toggleHttpPlatform(pid, val)}
                            className="group relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
                          >
                            <span className="inline-block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-[18px]" />
                          </Switch>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <Disclosure>
                {({ open }) => (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/55 px-4 py-3">
                    <DisclosureButton className="flex w-full cursor-pointer items-center justify-between text-left text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]">
                      <span className="inline-flex items-center gap-2">
                        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                        <span>高级参数（平台映射 JSON / 请求头 / POST 请求体）</span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform ${
                          open ? "rotate-180" : ""
                        }`}
                        strokeWidth={1.85}
                      />
                    </DisclosureButton>
                    <DisclosurePanel className="mt-3 space-y-3">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <Field>
                          <Label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                            平台名映射 JSON（如 wy → netease）
                          </Label>
                          <Input
                            type="text"
                            value={httpPlatformMap}
                            onChange={(e) => setHttpPlatformMap(e.target.value)}
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
                          />
                        </Field>
                        <Field>
                          <Label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                            自定义请求头 JSON（支持 {"{key}"}）
                          </Label>
                          <Input
                            type="text"
                            value={httpHeaders}
                            onChange={(e) => setHttpHeaders(e.target.value)}
                            placeholder='{"X-API-Key":"{key}"}'
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
                          />
                        </Field>
                      </div>
                      {httpMethod === "POST" ? (
                        <Field>
                          <Label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                            POST 请求体模板（可选，支持占位符）
                          </Label>
                          <Textarea
                            rows={3}
                            value={httpBody}
                            onChange={(e) => setHttpBody(e.target.value)}
                            placeholder='{"platform":"{platform}","id":"{id}","quality":"{quality}"}'
                            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
                          />
                        </Field>
                      ) : null}
                    </DisclosurePanel>
                  </div>
                )}
              </Disclosure>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Field className="flex items-center gap-2.5">
                  <Switch
                    checked={httpActivate}
                    onChange={setHttpActivate}
                    className="group relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
                  >
                    <span className="inline-block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-[18px]" />
                  </Switch>
                  <Label className="cursor-pointer text-[13px] font-medium text-[var(--text-secondary)]">
                    保存后立即设为当前启用音源
                  </Label>
                </Field>

                <Button
                  type="submit"
                  disabled={httpSubmitting}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                  <span>{httpSubmitting ? "保存中..." : "保存 HTTP 模板音源"}</span>
                </Button>
              </div>
            </form>
          </TabPanel>
        </TabPanels>
      </TabGroup>
      </div>

      {/* Collapsible Official Platform Icon Registry Reference */}
      <Disclosure>
        {({ open }) => (
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
            <DisclosureButton className="flex w-full cursor-pointer items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-2.5">
                <Shapes className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                <div>
                  <h3 className="text-[14px] font-bold text-[var(--text)]">
                    内置平台图标注册表（{listRegisteredPlatforms().length} 个平台 · 别名自动匹配）
                  </h3>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    覆盖国内主流、海外主流及常见自建/聚合媒体平台，未命中时自动回退极简音符图标。
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform ${
                  open ? "rotate-180" : ""
                }`}
                strokeWidth={1.85}
              />
            </DisclosureButton>

            <DisclosurePanel className="mt-4 space-y-4 border-t border-[var(--border)] pt-4">
              {/* Interactive alias resolution preview */}
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  type="text"
                  value={aliasProbe}
                  onChange={(e) => setAliasProbe(e.target.value)}
                  placeholder="输入平台 ID 或别名测试匹配（如 netease / bilibili / spotify / navidrome / custom）"
                  className="min-w-[260px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[12.5px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)]"
                />
                {probeResult ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[12.5px]">
                    <PlatformIcon id={aliasProbe} size={18} />
                    <span className="font-semibold text-[var(--text)]">{probeResult.name}</span>
                    <span className="font-mono text-[11px] text-[var(--text-tertiary)]">
                      {probeResult.isFallback ? "回退音符图标" : `id: ${probeResult.id}`}
                    </span>
                  </div>
                ) : null}
              </div>

              {PLATFORM_CATEGORIES.map((cat) => {
                const items = listRegisteredPlatforms(cat.id);
                return (
                  <div key={cat.id} className="space-y-2">
                    <div className="text-[12px] font-semibold text-[var(--text-tertiary)]">
                      {cat.label} ({items.length})
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2"
                        >
                          <PlatformIcon id={item.id} size={18} />
                          <div className="min-w-0">
                            <div className="truncate text-[12.5px] font-medium text-[var(--text)]">
                              {item.name}
                            </div>
                            <div className="truncate font-mono text-[10.5px] text-[var(--text-tertiary)]">
                              {item.aliases.slice(0, 2).join(" / ")}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center gap-2.5 border-t border-[var(--border)] pt-3 text-[12px] text-[var(--text-secondary)]">
                <PlatformIcon id="__unknown_custom_source__" size={18} />
                <span>未命中平台时的默认回退图标（极简音符） · 支持通过</span>
                <code className="rounded bg-[var(--code-bg)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--text)]">
                  registerPlatformIcon()
                </code>
                <span>扩展新平台。</span>
              </div>
            </DisclosurePanel>
          </section>
        )}
      </Disclosure>
    </div>
  );
}
