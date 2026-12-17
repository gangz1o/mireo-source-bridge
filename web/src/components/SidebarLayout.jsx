import {
  Button,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  Switch,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  Download,
  ExternalLink,
  Layers,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Settings2,
  Sun,
  X,
} from "lucide-react";
import React, { Fragment, useState } from "react";

import { GITHUB_REPO_URL, GitHubIcon } from "./GitHubIcon";
import { RUNTIME_LABELS } from "../lib/api";

export const NAV_ITEMS = [
  {
    id: "overview",
    label: "概览统计",
    subtitle: "每日听歌趋势、频道分布与服务接入状态",
    icon: BarChart3,
  },
  {
    id: "sources",
    label: "音源管理",
    subtitle: "切换当前启用音源、勾选频道与拉取更新",
    icon: Layers,
  },
  {
    id: "import",
    label: "导入转换",
    subtitle: "将洛雪 .js 脚本或通用 HTTP 接口转为 Mireo API",
    icon: PlusCircle,
  },
  {
    id: "tester",
    label: "在线自检",
    subtitle: "端到端检测 L1 搜索、取流、Range 206 与 L2 歌词",
    icon: Activity,
  },
  {
    id: "settings",
    label: "接入设置",
    subtitle: "服务信息、Bearer Token 鉴权与 .mireosource 导出",
    icon: Settings2,
  },
];

function SidebarContent({
  activeTab,
  onSelectTab,
  appState,
  theme,
  onToggleTheme,
  onLogout,
  onCloseDrawer,
}) {
  const activeSource = appState?.sources?.find((s) => s.id === appState.activeSourceId);
  const runtimeLabel = RUNTIME_LABELS[appState?.runtime] || "Open Source API v1";

  return (
    <div className="flex h-full flex-col bg-[var(--surface)] text-[var(--text)]">
      {/* Brand header — bare official Mireo logo, zero background box */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src="/logo.png" alt="Mireo" className="h-8 w-8 shrink-0 object-contain" />
          <div className="min-w-0">
            <div className="truncate text-[14.5px] font-bold tracking-tight text-[var(--text)]">
              Mireo Bridge
            </div>
            <div className="truncate text-[11px] font-medium text-[var(--text-tertiary)]">
              {runtimeLabel}
            </div>
          </div>
        </div>
        {onCloseDrawer ? (
          <Button
            type="button"
            onClick={onCloseDrawer}
            className="inline-flex cursor-pointer items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text)] lg:hidden"
            aria-label="关闭菜单"
          >
            <X className="h-5 w-5" strokeWidth={1.85} />
          </Button>
        ) : null}
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                if (onCloseDrawer) onCloseDrawer();
              }}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13.5px] transition ${
                isActive
                  ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                  : "font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  isActive ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                }`}
                strokeWidth={1.8}
              />
              <span className="truncate">{item.label}</span>
              {item.id === "sources" && appState?.sources ? (
                <span className="ml-auto text-[11.5px] tabular-nums text-[var(--text-tertiary)]">
                  {appState.sources.length}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Active Source + Theme Switch + Logout */}
      <div className="space-y-3 border-t border-[var(--border)] p-3.5">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
          <div className="flex items-center gap-2 text-[11.5px] font-medium text-[var(--text-tertiary)]">
            <span
              className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                activeSource ? "bg-[var(--ok)]" : "bg-[var(--err)]"
              }`}
            />
            <span>{activeSource ? "当前启用音源" : "尚未启用音源"}</span>
          </div>
          <div className="mt-0.5 truncate text-[12.5px] font-semibold text-[var(--text)]">
            {activeSource ? activeSource.name : "请导入或启用音源"}
          </div>
        </div>

        <div className="flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-secondary)]">
            {theme === "dark" ? (
              <Moon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.8} />
            ) : (
              <Sun className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.8} />
            )}
            <span>{theme === "dark" ? "深色模式" : "浅色模式"}</span>
          </span>
          <Switch
            checked={theme === "dark"}
            onChange={onToggleTheme}
            aria-label="切换明暗主题"
            className="group relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors data-[checked]:bg-[var(--accent)]"
          >
            <span className="inline-block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--surface)] shadow-sm transition group-data-[checked]:translate-x-[18px]" />
          </Switch>
        </div>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          title="访问 GitHub 开源仓库"
          className="flex w-full items-center gap-2.5 px-1 text-[12.5px] font-medium text-[var(--text-secondary)] transition hover:text-[var(--text)]"
        >
          <GitHubIcon size={16} />
          <span className="truncate">GitHub 开源仓库</span>
        </a>

        <Button
          type="button"
          onClick={onLogout}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} />
          <span>退出登录</span>
        </Button>
      </div>
    </div>
  );
}

export function SidebarLayout({
  activeTab,
  onSelectTab,
  appState,
  theme,
  onToggleTheme,
  onLogout,
  onCopyToken,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  async function handleCopyTokenClick() {
    await onCopyToken();
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 1800);
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border)] lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:flex-col">
        <SidebarContent
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          appState={appState}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onLogout={onLogout}
        />
      </aside>

      {/* Mobile Drawer Sidebar via Headless UI Dialog */}
      <Transition show={mobileOpen} as={Fragment}>
        <Dialog as="div" className="relative z-40 lg:hidden" onClose={setMobileOpen}>
          <TransitionChild
            as={Fragment}
            enter="transition-opacity ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <DialogBackdrop className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          </TransitionChild>

          <div className="fixed inset-0 flex">
            <TransitionChild
              as={Fragment}
              enter="transition ease-out duration-200 transform"
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave="transition ease-in duration-150 transform"
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <DialogPanel className="relative flex w-72 max-w-[82vw] flex-1 flex-col border-r border-[var(--border)] shadow-[var(--shadow-float)]">
                <SidebarContent
                  activeTab={activeTab}
                  onSelectTab={onSelectTab}
                  appState={appState}
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  onLogout={onLogout}
                  onCloseDrawer={() => setMobileOpen(false)}
                />
              </DialogPanel>
            </TransitionChild>
          </div>
        </Dialog>
      </Transition>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex cursor-pointer items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)] lg:hidden"
                aria-label="打开导航栏"
              >
                <Menu className="h-5 w-5 shrink-0" strokeWidth={1.85} />
              </Button>
              <div className="min-w-0">
                <h1 className="truncate text-[16px] font-bold tracking-tight text-[var(--text)]">
                  {currentNav.label}
                </h1>
                <p className="hidden truncate text-[12px] text-[var(--text-secondary)] sm:block">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/admin/api/export/mireosource"
                download="mireo-source.mireosource"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                <span>下载 .mireosource</span>
              </a>
              <a
                href={appState?.deepLink || "#"}
                className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)] sm:inline-flex"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.85} />
                <span>唤起 Mireo</span>
              </a>
              <Button
                type="button"
                onClick={handleCopyTokenClick}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
              >
                {copiedToken ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ok)]" strokeWidth={2} />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.85} />
                )}
                <span>{copiedToken ? "已复制" : "复制 Token"}</span>
              </Button>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                title="GitHub 开源仓库 (gangz1o/mireo-source-bridge)"
                aria-label="访问 GitHub 开源仓库"
                className="inline-flex items-center justify-center p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text)]"
              >
                <GitHubIcon size={19} />
              </a>
            </div>
          </div>
        </header>

        {/* Active View Area */}
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
