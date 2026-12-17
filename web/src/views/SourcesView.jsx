import {
  Button,
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
  Switch,
} from "@headlessui/react";
import {
  CheckCircle2,
  ChevronDown,
  Code2,
  Layers,
  Pencil,
  PlusCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import React, { useState } from "react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  PLATFORM_IDS,
  PlatformIcon,
  getPlatformMeta,
  resolvePlatformIcon,
} from "../components/PlatformIcons";
import { SourceEditDialog } from "../components/SourceEditDialog";
import { apiRequest, formatRelativeTime } from "../lib/api";

export function SourcesView({ appState, onReloadState, onNotify, onNavigate }) {
  const [refreshingId, setRefreshingId] = useState(null);
  const [activatingId, setActivatingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState(null);

  const sources = appState?.sources || [];

  async function handleActivate(sourceId) {
    setActivatingId(sourceId);
    try {
      await apiRequest(`/admin/api/sources/${encodeURIComponent(sourceId)}/activate`, {
        method: "POST",
      });
      onNotify("已切换当前启用音源");
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setActivatingId(null);
    }
  }

  async function handleRefresh(sourceId) {
    setRefreshingId(sourceId);
    try {
      await apiRequest(`/admin/api/sources/${encodeURIComponent(sourceId)}/refresh`, {
        method: "POST",
      });
      onNotify("远程脚本已刷新并重新验证");
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleTogglePlatform(source, pid, enabled) {
    const current = Array.isArray(source.enabledPlatforms) ? source.enabledPlatforms : [];
    const next = enabled
      ? PLATFORM_IDS.filter((id) => id === pid || current.includes(id))
      : current.filter((id) => id !== pid);

    if (next.length === 0) {
      onNotify("至少需要保留一个启用平台", "error");
      return;
    }

    try {
      await apiRequest(`/admin/api/sources/${encodeURIComponent(source.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ enabledPlatforms: next }),
      });
      onNotify(`已${enabled ? "启用" : "停用"} ${getPlatformMeta(pid).name}`);
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
    }
  }

  async function handleRename(sourceId, newName) {
    try {
      await apiRequest(`/admin/api/sources/${encodeURIComponent(sourceId)}`, {
        method: "PATCH",
        body: JSON.stringify({ name: newName }),
      });
      onNotify("已更新音源名称");
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
      throw err;
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/admin/api/sources/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      onNotify(`已删除音源「${deleteTarget.name}」`);
      setDeleteTarget(null);
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2.5">
          <Layers className="h-5 w-5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
          <div>
            <h2 className="text-[15px] font-bold text-[var(--text)]">
              已配置音源 ({sources.length})
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)]">
              切换当前启用音源或调整支持频道后即时热生效，无需重启服务。
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => onNavigate("import")}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-[13px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
        >
          <PlusCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
          <span>导入新音源</span>
        </Button>
      </div>

      {/* Empty state */}
      {sources.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center shadow-[var(--shadow-card)]">
          <Layers className="mx-auto h-9 w-9 text-[var(--text-tertiary)]" strokeWidth={1.6} />
          <h3 className="mt-3 text-[15px] font-semibold text-[var(--text)]">还没有配置任何音源</h3>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-[var(--text-secondary)]">
            前往「导入转换」粘贴洛雪 .js 音源直链、上传本地脚本或配置自定义 HTTP 取流模板。
          </p>
          <Button
            type="button"
            onClick={() => onNavigate("import")}
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
          >
            <PlusCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            <span>前往导入音源</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {sources.map((src) => {
            const isActive = src.id === appState.activeSourceId;
            const kindLabel = src.kind === "lx-script" ? "LX .js 沙箱" : "HTTP 模板";
            const detectedKeys = PLATFORM_IDS.filter((pid) => Boolean(src.detectedPlatforms?.[pid]));
            const extraKeys = Object.keys(src.detectedPlatforms || {}).filter(
              (pid) => !PLATFORM_IDS.includes(pid)
            );
            const allKeys = [...detectedKeys, ...extraKeys];

            const metaBits = [];
            if (src.meta?.version) metaBits.push(`v${src.meta.version}`);
            if (src.meta?.author) metaBits.push(`作者：${src.meta.author}`);
            if (src.updatedAt) metaBits.push(`更新：${formatRelativeTime(src.updatedAt)}`);

            const matchedBrand =
              resolvePlatformIcon(src.name, { allowSubstring: true }) ||
              resolvePlatformIcon(src.sourceUrl, { allowSubstring: true }) ||
              resolvePlatformIcon(src.template?.url, { allowSubstring: true });

            return (
              <article
                key={src.id}
                className={`rounded-2xl border p-5 transition shadow-[var(--shadow-card)] ${
                  isActive
                    ? "border-[var(--accent)] bg-[var(--surface)]"
                    : "border-[var(--border)] bg-[var(--surface)]"
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {matchedBrand ? <PlatformIcon id={matchedBrand.id} size={18} /> : null}
                      <h3 className="text-[15.5px] font-bold text-[var(--text)]">{src.name}</h3>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--ok)]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                          <span>当前启用</span>
                        </span>
                      ) : null}
                      <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
                        {kindLabel}
                      </span>
                    </div>

                    <p className="break-all text-[12px] text-[var(--text-secondary)]">
                      {metaBits.join(" · ") || "已就绪"}
                      {src.sourceUrl ? ` · ${src.sourceUrl}` : ""}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!isActive ? (
                      <Button
                        type="button"
                        disabled={activatingId === src.id}
                        onClick={() => handleActivate(src.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                      >
                        {activatingId === src.id ? "切换中..." : "设为当前音源"}
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      onClick={() => setEditTarget(src)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
                    >
                      <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.85} />
                      <span>重命名</span>
                    </Button>

                    {src.sourceUrl ? (
                      <Button
                        type="button"
                        disabled={refreshingId === src.id}
                        onClick={() => handleRefresh(src.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)] disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] ${
                            refreshingId === src.id ? "animate-spin" : ""
                          }`}
                          strokeWidth={1.85}
                        />
                        <span>{refreshingId === src.id ? "刷新中..." : "拉取更新"}</span>
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      onClick={() => setDeleteTarget(src)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--err)]/30 bg-transparent px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--err)] transition hover:bg-[var(--err-soft)]"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                      <span>删除</span>
                    </Button>
                  </div>
                </div>

                {/* Channel Switches with bare Official Platform Icons */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                  {allKeys.map((pid) => {
                    const enabled = (src.enabledPlatforms || []).includes(pid);
                    const meta = getPlatformMeta(pid);
                    const quals = (src.detectedPlatforms?.[pid]?.qualities || []).join(" / ");
                    return (
                      <div
                        key={pid}
                        className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                          enabled
                            ? "border-[var(--border-strong)] bg-[var(--bg)]"
                            : "border-[var(--border)] bg-[var(--bg)]/50 opacity-70"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PlatformIcon id={pid} size={19} />
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold text-[var(--text)]">
                              {meta.name}
                            </div>
                            <div className="truncate font-mono text-[11px] text-[var(--text-tertiary)]">
                              {quals || "默认音质"}
                            </div>
                          </div>
                        </div>

                        <Switch
                          checked={enabled}
                          onChange={(val) => handleTogglePlatform(src, pid, val)}
                          aria-label={`切换 ${meta.name} 频道`}
                          className="group relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
                        >
                          <span className="inline-block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-[18px]" />
                        </Switch>
                      </div>
                    );
                  })}
                </div>

                {/* Disclosure for Technical Template / Script Details */}
                {src.template || src.scriptPreview ? (
                  <Disclosure>
                    {({ open }) => (
                      <div className="mt-3.5 border-t border-[var(--border)] pt-3">
                        <DisclosureButton className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text)]">
                          <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.85} />
                          <span>查看{src.template ? "取流模板详情" : "脚本预览"}</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                              open ? "rotate-180" : ""
                            }`}
                            strokeWidth={1.85}
                          />
                        </DisclosureButton>
                        <DisclosurePanel className="mt-2.5">
                          <pre className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--code-bg)] p-3 font-mono text-[11.5px] leading-relaxed text-[var(--text)]">
                            {src.template
                              ? `${src.template.method || "GET"} ${src.template.url}\n响应 URL 字段：${
                                  src.template.responseUrlPath || "url"
                                }${src.template.hasApiKey ? `\nAPI Key：${src.template.apiKeyMasked}` : ""}`
                              : src.scriptPreview}
                          </pre>
                        </DisclosurePanel>
                      </div>
                    )}
                  </Disclosure>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <SourceEditDialog
        source={editTarget}
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        onSave={handleRename}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title={`删除音源「${deleteTarget?.name || ""}」？`}
        description="删除后该音源配置将从持久化存储中移除。如果它是当前启用音源，系统将自动回退到剩余列表中的第一个音源。"
        confirmLabel="确认删除"
      />
    </div>
  );
}
