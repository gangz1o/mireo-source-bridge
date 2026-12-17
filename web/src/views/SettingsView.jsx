import {
  Button,
  Description,
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
  Field,
  Input,
  Label,
  Switch,
} from "@headlessui/react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  Globe,
  KeyRound,
  Link2,
  RotateCcw,
  Save,
  Settings2,
  Terminal,
} from "lucide-react";
import React, { useEffect, useState } from "react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { apiRequest } from "../lib/api";

export function SettingsView({ appState, onReloadState, onNotify }) {
  const [serviceName, setServiceName] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [autoFallback, setAutoFallback] = useState(true);
  const [newPassword, setNewPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  useEffect(() => {
    if (!appState) return;
    setServiceName(appState.service?.name || "");
    setServiceId(appState.service?.id || "");
    setServiceDescription(appState.service?.description || "");
    setPublicBaseUrl(appState.service?.publicBaseUrl || "");
    setAutoFallback(Boolean(appState.auth?.autoQualityFallback));
  }, [appState]);

  async function copyText(key, text, label) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify(`已复制${label}`);
    setTimeout(() => setCopiedKey(""), 1800);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        serviceName: serviceName.trim(),
        serviceId: serviceId.trim(),
        serviceDescription: serviceDescription.trim(),
        publicBaseUrl: publicBaseUrl.trim(),
        autoQualityFallback: autoFallback,
      };
      if (newPassword) payload.newAdminPassword = newPassword;

      await apiRequest("/admin/api/settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setNewPassword("");
      onNotify("服务设置已保存");
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleRotateConfirm() {
    setRotating(true);
    try {
      await apiRequest("/admin/api/settings", {
        method: "PUT",
        body: JSON.stringify({ rotateToken: true }),
      });
      onNotify("已生成新的 Bearer Token");
      setRotateOpen(false);
      await onReloadState();
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setRotating(false);
    }
  }

  const mireoConfigStr = JSON.stringify(appState?.mireoConfig || {}, null, 2);
  const cliCommand =
    `curl -fsSL https://openapi.mmusic.vip/v1/mireo-source-check.mjs -o mireo-source-check.mjs\n` +
    `node mireo-source-check.mjs --config ./mireo-source.mireosource --query "周杰伦"`;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left: Service & Security Settings */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 xl:col-span-7">
        <div className="mb-5 flex items-center gap-2.5">
          <Settings2 className="h-5 w-5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
          <div>
            <h2 className="text-[15.5px] font-bold text-[var(--text)]">服务与鉴权设置</h2>
            <p className="text-[12px] text-[var(--text-secondary)]">
              配置服务元数据、对外域名、Bearer Token 鉴权及音质自动回退策略。
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                在觅乐中显示的音源名称
              </Label>
              <Input
                type="text"
                required
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[13.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
              />
            </Field>

            <Field>
              <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
                服务 ID（字母 / 数字 / .-_）
              </Label>
              <Input
                type="text"
                required
                pattern="^[A-Za-z0-9._-]{1,64}$"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[13px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
              />
            </Field>
          </div>

          <Field>
            <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
              服务描述（可选，展示在 /v1/manifest）
            </Label>
            <Input
              type="text"
              maxLength={300}
              value={serviceDescription}
              onChange={(e) => setServiceDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[13px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </Field>

          <Field>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <Label className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)]">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.85} />
                <span>对外访问地址（Base URL）</span>
              </Label>
              <Button
                type="button"
                onClick={() => setPublicBaseUrl(window.location.origin)}
                className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
              >
                填入当前浏览器地址
              </Button>
            </div>
            <Input
              type="url"
              required
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
            <Description className="mt-1 text-[11.5px] text-[var(--text-tertiary)]">
              用于生成 .mireosource 配置与 Deep Link，支持 http/https、公网 IP 及反代子路径。
            </Description>
          </Field>

          <Field>
            <Label className="mb-1.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)]">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.85} />
              <span>觅乐客户端 Bearer Token</span>
            </Label>
            <div className="flex flex-wrap gap-2 sm:flex-nowrap">
              <Input
                type="text"
                readOnly
                value={appState?.auth?.mireoToken || ""}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 font-mono text-[12px] text-[var(--text)] outline-none"
              />
              <Button
                type="button"
                onClick={() => copyText("token", appState?.auth?.mireoToken || "", " Bearer Token")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
              >
                {copiedKey === "token" ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ok)]" strokeWidth={2} />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.85} />
                )}
                <span>复制</span>
              </Button>
              <Button
                type="button"
                onClick={() => setRotateOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--err)]/30 bg-transparent px-3 py-2 text-[12.5px] font-medium text-[var(--err)] transition hover:bg-[var(--err-soft)]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                <span>重置 Token</span>
              </Button>
            </div>
          </Field>

          <Field className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3">
            <div>
              <Label className="block cursor-pointer text-[13px] font-semibold text-[var(--text)]">
                音质自动向下回退
              </Label>
              <Description className="text-[12px] text-[var(--text-secondary)]">
                当请求高音质（如 hires / flac）取流失败时，自动向低一档可用音质回退。
              </Description>
            </div>
            <Switch
              checked={autoFallback}
              onChange={setAutoFallback}
              className="group relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
            >
              <span className="inline-block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-[18px]" />
            </Switch>
          </Field>

          <Field>
            <Label className="mb-1.5 block text-[12.5px] font-semibold text-[var(--text-secondary)]">
              修改管理台登录密码（留空则不修改）
            </Label>
            <Input
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="至少 6 位，留空保持当前密码不变"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[13.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </Field>

          <div className="pt-1">
            <Button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <Save className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              <span>{saving ? "保存中..." : "保存设置"}</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Right: .mireosource Export & Verification */}
      <section className="space-y-4 xl:col-span-5">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileJson className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
              <h3 className="text-[15px] font-bold text-[var(--text)]">.mireosource 配置预览</h3>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => copyText("config", mireoConfigStr, " .mireosource JSON")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
              >
                {copiedKey === "config" ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ok)]" strokeWidth={2} />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.85} />
                )}
                <span>复制 JSON</span>
              </Button>
              <a
                href="/admin/api/export/mireosource"
                download="mireo-source.mireosource"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                <span>下载文件</span>
              </a>
            </div>
          </div>

          <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-[var(--border)] bg-[var(--code-bg)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--text)]">
            {mireoConfigStr}
          </pre>

          <div className="mt-4 space-y-2.5">
            <Disclosure defaultOpen>
              {({ open }) => (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3.5 py-2.5">
                  <DisclosureButton className="flex w-full cursor-pointer items-center justify-between text-left text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                      <span>一键导入 Deep Link（不含明文 Token）</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                      strokeWidth={1.85}
                    />
                  </DisclosureButton>
                  <DisclosurePanel className="mt-2.5 space-y-2">
                    <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-[var(--border)] bg-[var(--code-bg)] p-2.5 font-mono text-[11.5px] text-[var(--text)]">
                      {appState?.deepLink || ""}
                    </pre>
                    <p className="text-[11.5px] text-[var(--text-tertiary)]">
                      直接粘贴上方 JSON 到觅乐 App「导入开放音源」可自动带入地址与 Bearer Token。
                    </p>
                  </DisclosurePanel>
                </div>
              )}
            </Disclosure>

            <Disclosure>
              {({ open }) => (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3.5 py-2.5">
                  <DisclosureButton className="flex w-full cursor-pointer items-center justify-between text-left text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                      <span>官方 CLI 契约全量自检命令</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                      strokeWidth={1.85}
                    />
                  </DisclosureButton>
                  <DisclosurePanel className="mt-2.5 space-y-2">
                    <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-[var(--border)] bg-[var(--code-bg)] p-2.5 font-mono text-[11.5px] text-[var(--text)]">
                      {cliCommand}
                    </pre>
                    <Button
                      type="button"
                      onClick={() => copyText("cli", cliCommand, " CLI 自检命令")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                    >
                      <Copy className="h-3 w-3 shrink-0" strokeWidth={1.85} />
                      <span>复制命令</span>
                    </Button>
                  </DisclosurePanel>
                </div>
              )}
            </Disclosure>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={rotateOpen}
        onClose={() => setRotateOpen(false)}
        onConfirm={handleRotateConfirm}
        loading={rotating}
        title="重置 Bearer Token？"
        description="重置后旧 Token 将立即失效，之前已导入的觅乐客户端需要重新复制并更新新的 Token 才能继续访问。"
        confirmLabel="确认重置"
      />
    </div>
  );
}
