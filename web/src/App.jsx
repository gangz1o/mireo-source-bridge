import React, { useCallback, useEffect, useRef, useState } from "react";

import { NAV_ITEMS, SidebarLayout } from "./components/SidebarLayout";
import { ToastStack } from "./components/Toast";
import { apiRequest } from "./lib/api";
import { AuthView } from "./views/AuthView";
import { ImportView } from "./views/ImportView";
import { OverviewView } from "./views/OverviewView";
import { SettingsView } from "./views/SettingsView";
import { SourcesView } from "./views/SourcesView";
import { TesterView } from "./views/TesterView";

const VALID_TABS = new Set(NAV_ITEMS.map((i) => i.id));

function readInitialTheme() {
  try {
    const saved = localStorage.getItem("msb-theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function readInitialTab() {
  const hash = (window.location.hash || "").replace(/^#/, "");
  return VALID_TABS.has(hash) ? hash : "overview";
}

export function App() {
  const [theme, setTheme] = useState(readInitialTheme);
  const [booting, setBooting] = useState(true);
  const [authStatus, setAuthStatus] = useState({
    initialized: true,
    authenticated: false,
    hasSources: false,
    runtime: null,
  });
  const [appState, setAppState] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(readInitialTab);
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);

  // Sync theme attribute & class on <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("msb-theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message, variant = "success") => {
      const id = ++toastIdRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3200);
    },
    [dismissToast]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleSelectTab = useCallback((tab) => {
    if (!VALID_TABS.has(tab)) return;
    setActiveTab(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.replaceState(null, "", `#${tab}`);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await apiRequest("/admin/api/stats?days=30");
      setStats(data);
    } catch (err) {
      if (err.status === 401) {
        setAuthStatus((prev) => ({ ...prev, authenticated: false }));
      } else {
        notify(err.message, "error");
      }
    } finally {
      setStatsLoading(false);
    }
  }, [notify]);

  const loadStateAndStats = useCallback(async () => {
    try {
      const [stateData, statsData] = await Promise.all([
        apiRequest("/admin/api/state"),
        apiRequest("/admin/api/stats?days=30"),
      ]);
      setAppState(stateData);
      setStats(statsData);
      setAuthStatus((prev) => ({
        ...prev,
        initialized: true,
        authenticated: true,
        hasSources: (stateData?.sources?.length || 0) > 0,
        runtime: stateData?.runtime || prev.runtime,
      }));
    } catch (err) {
      if (err.status === 401) {
        setAuthStatus((prev) => ({ ...prev, authenticated: false }));
      } else {
        notify(err.message, "error");
      }
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await apiRequest("/admin/api/auth/status");
        if (!active) return;
        setAuthStatus(status);
        if (status.authenticated) {
          await loadStateAndStats();
        }
      } catch (err) {
        if (active) notify(err.message, "error");
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadStateAndStats, notify]);

  // Refresh stats automatically when switching back to overview
  useEffect(() => {
    if (authStatus.authenticated && activeTab === "overview") {
      loadStats();
    }
  }, [activeTab, authStatus.authenticated, loadStats]);

  async function handleAuthenticated(wasFirstSetup) {
    await loadStateAndStats();
    if (wasFirstSetup) {
      handleSelectTab("import");
    }
  }

  async function handleLogout() {
    try {
      await apiRequest("/admin/api/auth/logout", { method: "POST" });
    } finally {
      setAppState(null);
      setStats(null);
      setAuthStatus((prev) => ({ ...prev, authenticated: false }));
    }
  }

  async function handleCopyToken() {
    if (!appState?.auth?.mireoToken) return;
    await navigator.clipboard.writeText(appState.auth.mireoToken);
    notify("已复制 Bearer Token");
  }

  async function handleResetStats() {
    try {
      await apiRequest("/admin/api/stats", { method: "DELETE" });
      notify("已清空听歌统计数据");
      await loadStats();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  return (
    <>
      {booting ? (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text-secondary)]">
          <div className="flex items-center gap-3 text-[13.5px] font-medium">
            <img src="/logo.png" alt="Mireo" className="h-7 w-7 animate-pulse object-contain" />
            <span>正在加载管理台...</span>
          </div>
        </div>
      ) : !authStatus.authenticated || !appState ? (
        <AuthView
          initialized={authStatus.initialized}
          runtime={authStatus.runtime}
          theme={theme}
          onToggleTheme={toggleTheme}
          onAuthenticated={handleAuthenticated}
          onNotify={notify}
        />
      ) : (
        <SidebarLayout
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          appState={appState}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onCopyToken={handleCopyToken}
        >
          {activeTab === "overview" ? (
            <OverviewView
              appState={appState}
              stats={stats}
              statsLoading={statsLoading}
              theme={theme}
              onRefreshStats={loadStats}
              onResetStats={handleResetStats}
              onNavigate={handleSelectTab}
            />
          ) : null}

          {activeTab === "sources" ? (
            <SourcesView
              appState={appState}
              onReloadState={loadStateAndStats}
              onNotify={notify}
              onNavigate={handleSelectTab}
            />
          ) : null}

          {activeTab === "import" ? (
            <ImportView
              appState={appState}
              onReloadState={loadStateAndStats}
              onNotify={notify}
              onNavigate={handleSelectTab}
            />
          ) : null}

          {activeTab === "tester" ? (
            <TesterView appState={appState} onNotify={notify} />
          ) : null}

          {activeTab === "settings" ? (
            <SettingsView
              appState={appState}
              onReloadState={loadStateAndStats}
              onNotify={notify}
            />
          ) : null}
        </SidebarLayout>
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
