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
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Moon,
  Sun,
} from "lucide-react";
import React, { useEffect, useState } from "react";

import { GITHUB_REPO_URL, GitHubIcon } from "../components/GitHubIcon";
import { RUNTIME_LABELS, apiRequest } from "../lib/api";

export function AuthView({
  initialized,
  runtime,
  theme,
  onToggleTheme,
  onAuthenticated,
  onNotify,
}) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [publicBaseUrl, setPublicBaseUrl] = useState(() => window.location.origin);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setErrorMsg("");
    setPassword("");
  }, [initialized]);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    if (password.length < 6) {
      setErrorMsg("管理员密码长度至少需要 6 位。");
      return;
    }

    setSubmitting(true);
    try {
      if (!initialized) {
        await apiRequest("/admin/api/auth/setup", {
          method: "POST",
          body: JSON.stringify({
            password,
            publicBaseUrl: publicBaseUrl.trim() || window.location.origin,
          }),
        });
        onNotify("管理员密码初始化成功");
      } else {
        await apiRequest("/admin/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ password }),
        });
      }
      setPassword("");
      await onAuthenticated(!initialized);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const runtimeLabel = RUNTIME_LABELS[runtime] || "Mireo Open Source API v1";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Top minimal utility header */}
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="Mireo" className="h-7 w-7 shrink-0 object-contain" />
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-[var(--text)]">
              Mireo Source Bridge
            </span>
            <span className="hidden text-[12px] text-[var(--text-tertiary)] sm:inline">
              {runtimeLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            title="GitHub 开源仓库 (gangz1o/mireo-source-bridge)"
            aria-label="访问 GitHub 开源仓库"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)] transition hover:text-[var(--text)]"
          >
            <GitHubIcon size={18} />
            <span className="hidden sm:inline">GitHub</span>
          </a>

          <div className="flex items-center gap-2.5">
            <Sun
              className={`h-4 w-4 shrink-0 ${theme === "light" ? "text-[var(--text)]" : "text-[var(--text-tertiary)]"}`}
              strokeWidth={1.75}
            />
            <Switch
              checked={theme === "dark"}
              onChange={onToggleTheme}
              aria-label="切换明暗主题"
              className="group relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
            >
              <span className="inline-block h-4 w-4 translate-x-1 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-6" />
            </Switch>
            <Moon
              className={`h-4 w-4 shrink-0 ${theme === "dark" ? "text-[var(--text)]" : "text-[var(--text-tertiary)]"}`}
              strokeWidth={1.75}
            />
          </div>
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-4">
        <div className="w-full max-w-[430px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Mireo Logo" className="h-10 w-10 shrink-0 object-contain" />
            <div>
              <h1 className="text-[18px] font-bold tracking-tight text-[var(--text)]">
                {initialized ? "登录管理台" : "首次使用 · 初始化向导"}
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                {initialized
                  ? "输入管理员密码以管理音源转换、听歌统计与接入配置"
                  : "设置管理员密码与对外访问地址，保护您的音源密钥与 Token"}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Field>
              <Label className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)]">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" strokeWidth={1.8} />
                <span>管理员密码</span>
              </Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoFocus
                  autoComplete={initialized ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={initialized ? "请输入管理员密码" : "请设置至少 6 位管理员密码"}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pl-3.5 pr-10 text-[13.5px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)]"
                />
                <Button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--text-tertiary)] transition hover:text-[var(--text)]"
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                  ) : (
                    <Eye className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                  )}
                </Button>
              </div>
              {!initialized ? (
                <Description className="mt-1.5 text-[12px] text-[var(--text-tertiary)]">
                  密码将使用强哈希存储于服务端持久化存储中，可随时在「接入设置」中修改。
                </Description>
              ) : null}
            </Field>

            {!initialized ? (
              <Disclosure defaultOpen>
                {({ open }) => (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-3.5 py-2.5">
                    <DisclosureButton className="flex w-full cursor-pointer items-center justify-between text-left text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
                        <span>服务对外访问地址（Base URL）</span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform ${
                          open ? "rotate-180" : ""
                        }`}
                        strokeWidth={1.8}
                      />
                    </DisclosureButton>
                    <DisclosurePanel className="mt-2.5 space-y-1.5">
                      <Field>
                        <Input
                          type="url"
                          value={publicBaseUrl}
                          onChange={(e) => setPublicBaseUrl(e.target.value)}
                          placeholder="https://music.example.com 或 http://IP:8787"
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                        />
                        <Description className="mt-1 text-[11.5px] text-[var(--text-tertiary)]">
                          用于生成 .mireosource 配置文件与 Deep Link，部署后可随时修改。
                        </Description>
                      </Field>
                    </DisclosurePanel>
                  </div>
                )}
              </Disclosure>
            ) : null}

            {errorMsg ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--err)]/25 bg-[var(--err-soft)] px-3 py-2.5 text-[12.5px] font-medium text-[var(--err)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <Button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[13.5px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <span>
                {submitting
                  ? initialized
                    ? "登录中..."
                    : "初始化中..."
                  : initialized
                    ? "登录管理台"
                    : "完成初始化并进入"}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} />
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-[11.5px] text-[var(--text-tertiary)]">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text)]"
            >
              <GitHubIcon size={14} />
              <span>gangz1o/mireo-source-bridge</span>
            </a>
            <span>{runtimeLabel}</span>
          </div>
        </div>
      </main>
    </div>
  );
}
