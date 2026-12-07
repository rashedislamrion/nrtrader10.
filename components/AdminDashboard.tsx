"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Database,
  ExternalLink,
  History,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import AdminLogin from "./AdminLogin";
import type {
  AdminSettingsResponse,
  AppSettings,
  PaginatedParticipants,
  SpinHistoryEntry,
  StorageMode,
} from "@/lib/types";

interface AdminDashboardProps {
  initialAuthenticated: boolean;
}

function ToggleSwitch({
  checked,
  onChange,
  disabled,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#07090E]/75 px-4 py-3.5 text-left transition hover:border-amber-400/35 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <div className="min-w-0">
        <div className="text-sm font-semibold text-white">{label}</div>
        {description && (
          <div className="mt-0.5 text-xs text-slate-400">{description}</div>
        )}
      </div>
      <div
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-gradient-to-r from-[#FACC15] to-[#D97706]" : "bg-white/15"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </div>
    </button>
  );
}

export default function AdminDashboard({
  initialAuthenticated,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [loading, setLoading] = useState(initialAuthenticated);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Settings state
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Winner selection state
  const [winnerInput, setWinnerInput] = useState("");
  const [winnerDropdownQuery, setWinnerDropdownQuery] = useState("");
  const [winnerMatches, setWinnerMatches] = useState<string[]>([]);

  // Telegram URL draft
  const [telegramDraft, setTelegramDraft] = useState("https://t.me/traderrapit1");

  // Participants state
  const [participantsPage, setParticipantsPage] =
    useState<PaginatedParticipants>({
      items: [],
      total: 0,
      page: 1,
      pageSize: 50,
      totalPages: 1,
    });
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [singleName, setSingleName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Spin History state
  const [history, setHistory] = useState<SpinHistoryEntry[]>([]);

  const showToast = useCallback(
    (type: "success" | "error", text: string) => {
      setToast({ type, text });
      window.setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 3500);
    },
    []
  );

  // Debounce participant table search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const fetchSettingsAndHistory = useCallback(async () => {
    try {
      const [sRes, hRes] = await Promise.all([
        fetch("/api/admin/settings", { cache: "no-store" }),
        fetch("/api/admin/history", { cache: "no-store" }),
      ]);
      if (sRes.status === 401 || hRes.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (sRes.ok) {
        const sData = (await sRes.json()) as AdminSettingsResponse;
        setSettings(sData);
        setStorageMode(sData.storageMode ?? null);
        setWinnerInput(sData.selectedWinner || "");
        setTelegramDraft(sData.telegramUrl);
      }
      if (hRes.ok) {
        const hData = (await hRes.json()) as { history: SpinHistoryEntry[] };
        setHistory(hData.history || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchParticipants = useCallback(
    async (targetPage: number, query: string) => {
      const params = new URLSearchParams({
        page: String(targetPage),
        pageSize: "50",
        search: query,
      });
      const res = await fetch(`/api/admin/participants?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as PaginatedParticipants;
        setParticipantsPage(data);
      }
    },
    []
  );

  useEffect(() => {
    if (!authenticated) return;
    setLoading(true);
    fetchSettingsAndHistory();
  }, [authenticated, fetchSettingsAndHistory]);

  useEffect(() => {
    if (!authenticated) return;
    fetchParticipants(page, debouncedSearch);
  }, [authenticated, page, debouncedSearch, fetchParticipants]);

  // Searchable dropdown candidates for Winner Selection
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({
        page: "1",
        pageSize: "20",
        search: winnerDropdownQuery,
      });
      const res = await fetch(`/api/admin/participants?${params.toString()}`, {
        cache: "no-store",
      });
      if (!active || !res.ok) return;
      const data = (await res.json()) as PaginatedParticipants;
      setWinnerMatches(data.items.map((item) => item.name));
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authenticated, winnerDropdownQuery, participantsPage.total]);

  const patchSettings = async (
    patch: Partial<AppSettings>,
    successMsg?: string
  ) => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = (await res.json()) as AdminSettingsResponse;
      if (!res.ok) {
        showToast("error", "Could not save settings.");
        return;
      }
      setSettings(data);
      if (data.storageMode) setStorageMode(data.storageMode);
      setWinnerInput(data.selectedWinner || "");
      setTelegramDraft(data.telegramUrl);
      fetchParticipants(page, debouncedSearch);
      if (successMsg) showToast("success", successMsg);
    } catch {
      showToast("error", "Network error saving settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSetWinner = async (name: string | null) => {
    const clean = name ? name.trim() : null;
    await patchSettings(
      { selectedWinner: clean || null },
      clean ? `Selected winner set to "${clean}".` : "Switched to Random Mode."
    );
  };

  const handleSingleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = singleName.trim();
    if (!trimmed) return;

    const res = await fetch("/api/admin/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast("error", data.error || "Could not add participant.");
      return;
    }
    setSingleName("");
    showToast("success", `Added "${trimmed}".`);
    fetchParticipants(1, debouncedSearch);
    setPage(1);
  };

  const uploadBulkNames = async (names: string[]) => {
    if (names.length === 0) {
      showToast("error", "No valid names found.");
      return;
    }

    setBulkBusy(true);
    let totalAdded = 0;
    let totalSkipped = 0;
    const CHUNK = 5000;

    try {
      for (let i = 0; i < names.length; i += CHUNK) {
        const chunk = names.slice(i, i + CHUNK);
        const res = await fetch("/api/admin/participants", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ names: chunk }),
        });
        if (!res.ok) {
          showToast("error", "Bulk upload failed partway.");
          break;
        }
        const summary = (await res.json()) as {
          added: number;
          skipped: number;
        };
        totalAdded += summary.added;
        totalSkipped += summary.skipped;
      }

      setBulkText("");
      showToast(
        "success",
        `Added ${totalAdded.toLocaleString()} participant(s) (${totalSkipped.toLocaleString()} skipped/duplicate).`
      );
      setPage(1);
      fetchParticipants(1, debouncedSearch);
    } catch {
      showToast("error", "Network error during bulk upload.");
    } finally {
      setBulkBusy(false);
    }
  };

  const parseNamesFromRaw = (raw: string): string[] => {
    return raw
      .split(/\r?\n/)
      .flatMap((line) => {
        const t = line.trim();
        if (!t) return [];
        if (t.includes(",")) {
          return t
            .split(",")
            .map((cell) => cell.replace(/^["']|["']$/g, "").trim());
        }
        return [t];
      })
      .filter(Boolean);
  };

  const handleBulkPasteSubmit = async () => {
    const names = parseNamesFromRaw(bulkText);
    await uploadBulkNames(names);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const names = parseNamesFromRaw(text);
    await uploadBulkNames(names);
  };

  const handleDeleteParticipant = async (id: string) => {
    const res = await fetch(
      `/api/admin/participants?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      fetchParticipants(page, debouncedSearch);
      showToast("success", "Participant removed.");
    }
  };

  const handleClearAllParticipants = async () => {
    const res = await fetch("/api/admin/participants?all=true", {
      method: "DELETE",
    });
    if (res.ok) {
      setConfirmClearAll(false);
      setPage(1);
      fetchParticipants(1, "");
      setSearchQuery("");
      showToast("success", "All participants cleared.");
    }
  };

  const handleClearHistory = async () => {
    const res = await fetch("/api/admin/history", { method: "DELETE" });
    if (res.ok) {
      setHistory([]);
      showToast("success", "Spin history cleared.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthenticated(false);
    setSettings(null);
  };

  if (!authenticated) {
    return <AdminLogin onSuccess={() => setAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#07090E] text-white">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#07090E]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 overflow-hidden rounded-xl ring-1 ring-amber-400/40">
              <Image
                src="/logo.png"
                alt="nrtrader10"
                width={36}
                height={36}
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h1 className="text-base font-bold text-white sm:text-lg">
                nrtrader10 Admin
              </h1>
              <p className="text-[11px] text-slate-400">
                Spin Wheel &amp; Telegram Control Panel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {storageMode && (
              <span
                className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold sm:inline-flex ${
                  storageMode === "redis" || storageMode === "supabase"
                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                    : storageMode === "ephemeral-tmp"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-white/15 bg-white/5 text-slate-300"
                }`}
              >
                <Database className="h-3 w-3" />
                <span>
                  {storageMode === "redis"
                    ? "Storage: Upstash Redis (Live)"
                    : storageMode === "supabase"
                    ? "Storage: Supabase (Live)"
                    : storageMode === "ephemeral-tmp"
                    ? "Storage: Ephemeral /tmp"
                    : "Storage: Local File"}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                fetchSettingsAndHistory();
                fetchParticipants(page, debouncedSearch);
              }}
              aria-label="Refresh dashboard"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
            >
              <span>View Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-semibold text-slate-300 transition hover:bg-rose-500/15 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 max-w-sm rounded-2xl border border-white/15 bg-[#101521] px-4 py-3 text-sm font-medium shadow-2xl">
          <span
            className={
              toast.type === "success" ? "text-emerald-400" : "text-rose-400"
            }
          >
            {toast.text}
          </span>
        </div>
      )}

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Ephemeral /tmp Storage Warning (Admin-only) */}
        {storageMode === "ephemeral-tmp" && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <div className="font-bold text-amber-300">
                Temporary /tmp Storage Active — Changes Won&apos;t Sync Across
                Visitors
              </div>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/85">
                Vercel is currently running on ephemeral serverless{" "}
                <code className="rounded bg-black/30 px-1 py-0.5">/tmp</code>{" "}
                storage. To sync Spinner ON/OFF, Selected Winner, Telegram
                Auto-Redirect, and Participants across all visitors and mobile
                devices, connect <strong>Upstash Redis</strong> (or{" "}
                <strong>Supabase</strong>) in your Vercel Project Storage /
                Environment Variables and redeploy.
              </p>
            </div>
          </div>
        )}

        {/* Mobile Storage Status Pill */}
        {storageMode && (
          <div className="flex sm:hidden">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                storageMode === "redis" || storageMode === "supabase"
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                  : storageMode === "ephemeral-tmp"
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border-white/15 bg-white/5 text-slate-300"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>
                {storageMode === "redis"
                  ? "Storage: Upstash Redis (Live)"
                  : storageMode === "supabase"
                  ? "Storage: Supabase (Live)"
                  : storageMode === "ephemeral-tmp"
                  ? "Storage: Ephemeral /tmp"
                  : "Storage: Local File"}
              </span>
            </span>
          </div>
        )}

        {loading && !settings ? (
          <div className="rounded-3xl border border-white/[0.08] bg-[#101521] p-10 text-center text-sm text-slate-400">
            Loading admin controls...
          </div>
        ) : (
          settings && (
            <>
              {/* Top 3 Control Cards Grid */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {/* 1. Spinner Controls */}
                <section className="rounded-3xl border border-white/[0.08] bg-[#101521] p-5 sm:p-6">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                      <Settings2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-white">
                        1. Spinner Controls
                      </h2>
                      <p className="text-xs text-slate-400">
                        Public wheel visibility &amp; entry
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <ToggleSwitch
                      checked={settings.spinnerEnabled}
                      disabled={savingSettings}
                      label="Show Spinner on Website"
                      description={
                        settings.spinnerEnabled
                          ? "Visible near top of homepage"
                          : "Completely hidden from visitors"
                      }
                      onChange={(next) =>
                        patchSettings(
                          { spinnerEnabled: next },
                          next ? "Spinner shown on website." : "Spinner hidden."
                        )
                      }
                    />

                    <ToggleSwitch
                      checked={settings.allowPublicEntry}
                      disabled={savingSettings}
                      label="Allow Visitors to Add Names"
                      description={
                        settings.allowPublicEntry
                          ? "Public name input is enabled"
                          : "Only admin-managed names appear"
                      }
                      onChange={(next) =>
                        patchSettings(
                          { allowPublicEntry: next },
                          next
                            ? "Public name entry enabled."
                            : "Public name entry disabled."
                        )
                      }
                    />
                  </div>
                </section>

                {/* 2. Winner Selection Control */}
                <section className="rounded-3xl border border-amber-400/25 bg-[#101521] p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                        <Crown className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          2. Winner Selection
                        </h2>
                        <p className="text-xs text-slate-400">
                          100% accurate spin landing
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Active Winner Status Badge */}
                  <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#07090E]/85 px-4 py-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Current Mode
                    </div>
                    {settings.selectedWinner ? (
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-amber-300">
                          Preset: {settings.selectedWinner}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSetWinner(null)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Clear (Random Mode)</span>
                        </button>
                      </div>
                    ) : (
                      <div className="mt-1 text-sm font-semibold text-emerald-400">
                        Random Mode (Fair random pick)
                      </div>
                    )}
                  </div>

                  {/* Direct Text Input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSetWinner(winnerInput);
                    }}
                    className="mt-4 space-y-2"
                  >
                    <label className="block text-xs font-medium text-slate-300">
                      Set Exact Winner Name
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={winnerInput}
                        onChange={(e) => setWinnerInput(e.target.value)}
                        placeholder="Type winner name..."
                        className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-[#07090E] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingSettings || !winnerInput.trim()}
                        className="inline-flex min-h-[42px] cursor-pointer items-center gap-1 rounded-xl bg-gradient-to-r from-[#FACC15] to-[#D97706] px-4 text-xs font-bold text-[#07090E] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Set</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      If not in list yet, it is automatically added to the pool.
                    </p>
                  </form>

                  {/* Searchable Existing Participants Picker */}
                  <div className="mt-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={winnerDropdownQuery}
                        onChange={(e) => setWinnerDropdownQuery(e.target.value)}
                        placeholder="Search participants to pick..."
                        className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#07090E]/80 py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
                      />
                    </div>
                    {winnerMatches.length > 0 && (
                      <div className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-white/10 bg-[#07090E]/70 p-2">
                        {winnerMatches.map((name) => {
                          const isSelected =
                            settings.selectedWinner?.toLowerCase() ===
                            name.toLowerCase();
                          return (
                            <button
                              key={name}
                              type="button"
                              onClick={() => {
                                setWinnerInput(name);
                                handleSetWinner(name);
                              }}
                              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                                isSelected
                                  ? "bg-amber-400 text-[#07090E] font-bold"
                                  : "border border-white/10 bg-white/5 text-slate-200 hover:border-amber-400/40 hover:bg-amber-500/15"
                              }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Auto-clear after 1 spin vs Keep active */}
                  <div className="mt-4">
                    <ToggleSwitch
                      checked={settings.autoClearWinner}
                      disabled={savingSettings}
                      label="Auto-clear after 1 spin"
                      description={
                        settings.autoClearWinner
                          ? "Resets to Random Mode after 1 spin"
                          : "Keeps selected winner active"
                      }
                      onChange={(next) =>
                        patchSettings(
                          { autoClearWinner: next },
                          next
                            ? "Will auto-clear winner after 1 spin."
                            : "Winner will stay active across spins."
                        )
                      }
                    />
                  </div>
                </section>

                {/* 3. Telegram Auto-Redirect Controls */}
                <section className="rounded-3xl border border-white/[0.08] bg-[#101521] p-5 sm:p-6">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                      <Send className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-white">
                        3. Telegram Auto-Redirect
                      </h2>
                      <p className="text-xs text-slate-400">
                        Only runs on homepage, never on /admin
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-4">
                    <ToggleSwitch
                      checked={settings.autoRedirectEnabled}
                      disabled={savingSettings}
                      label="Auto-Redirect to Telegram"
                      description={
                        settings.autoRedirectEnabled
                          ? `Redirects after ${settings.autoRedirectDelay}s`
                          : "Off — visitors stay on landing page"
                      }
                      onChange={(next) =>
                        patchSettings(
                          { autoRedirectEnabled: next },
                          next
                            ? "Telegram auto-redirect enabled."
                            : "Telegram auto-redirect disabled."
                        )
                      }
                    />

                    <div>
                      <div className="text-xs font-medium text-slate-300">
                        Redirect Delay
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-2">
                        {[2, 3, 4, 5].map((sec) => {
                          const active = settings.autoRedirectDelay === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              disabled={savingSettings}
                              onClick={() =>
                                patchSettings(
                                  { autoRedirectDelay: sec },
                                  `Redirect delay set to ${sec}s.`
                                )
                              }
                              className={`min-h-[40px] cursor-pointer rounded-xl text-sm font-semibold transition ${
                                active
                                  ? "bg-gradient-to-r from-[#FACC15] to-[#D97706] text-[#07090E] font-bold"
                                  : "border border-white/10 bg-[#07090E]/80 text-slate-300 hover:border-amber-400/40"
                              }`}
                            >
                              {sec}s
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        patchSettings(
                          { telegramUrl: telegramDraft },
                          "Telegram URL updated."
                        );
                      }}
                      className="space-y-2"
                    >
                      <label className="block text-xs font-medium text-slate-300">
                        Telegram URL
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={telegramDraft}
                          onChange={(e) => setTelegramDraft(e.target.value)}
                          placeholder="https://t.me/traderrapit1"
                          required
                          className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-[#07090E] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none sm:text-sm"
                        />
                        <button
                          type="submit"
                          disabled={savingSettings}
                          className="min-h-[42px] cursor-pointer rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  </div>
                </section>
              </div>

              {/* 4. Participants Manager & Spin History */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Participants Manager (2/3 width on desktop) */}
                <section className="rounded-3xl border border-white/[0.08] bg-[#101521] p-5 sm:p-6 lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                        <Users className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          4. Participants Manager
                        </h2>
                        <p className="text-xs text-slate-400">
                          Supports 100 to 50,000+ names cleanly
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/15 px-3.5 py-1 text-xs font-bold text-amber-300">
                      Total: {participantsPage.total.toLocaleString("en-US")}
                    </span>
                  </div>

                  {/* Single Add */}
                  <form
                    onSubmit={handleSingleAdd}
                    className="mt-5 flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={singleName}
                      onChange={(e) => setSingleName(e.target.value)}
                      placeholder="Add single participant name..."
                      maxLength={60}
                      className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#07090E] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FACC15] to-[#D97706] px-5 text-sm font-bold text-[#07090E] transition hover:brightness-110"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Name</span>
                    </button>
                  </form>

                  {/* Bulk Paste + File Upload */}
                  <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#07090E]/65 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-300">
                        Bulk Paste (one per line) or Upload .txt / .csv
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload .txt / .csv</span>
                        <input
                          type="file"
                          accept=".txt,.csv,text/plain,text/csv"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <textarea
                      rows={4}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={"Rahim Uddin\nKarim Ahmed\nNusrat Jahan\n..."}
                      className="mt-2.5 w-full rounded-xl border border-white/10 bg-[#07090E] p-3 text-sm text-white placeholder:text-slate-600 focus:border-amber-400/70 focus:outline-none"
                    />

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={bulkBusy || !bulkText.trim()}
                        onClick={handleBulkPasteSubmit}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{bulkBusy ? "Uploading..." : "Add Bulk List"}</span>
                      </button>

                      {!confirmClearAll ? (
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(true)}
                          disabled={participantsPage.total === 0}
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Clear All</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-rose-300">
                            Delete all {participantsPage.total.toLocaleString()}?
                          </span>
                          <button
                            type="button"
                            onClick={handleClearAllParticipants}
                            className="cursor-pointer rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearAll(false)}
                            className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Search & Paginated Table */}
                  <div className="mt-5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search participants..."
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#07090E] py-2 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                      />
                    </div>

                    <div className="mt-3 max-h-[380px] divide-y divide-white/5 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#07090E]/75">
                      {participantsPage.items.length === 0 ? (
                        <div className="p-6 text-center text-sm text-slate-500">
                          No participants found.
                        </div>
                      ) : (
                        participantsPage.items.map((p, idx) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-white/[0.03]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="w-8 shrink-0 text-xs text-slate-500">
                                {(participantsPage.page - 1) *
                                  participantsPage.pageSize +
                                  idx +
                                  1}
                                .
                              </span>
                              <span className="truncate font-medium text-slate-100">
                                {p.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteParticipant(p.id)}
                              aria-label={`Remove ${p.name}`}
                              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Pagination Controls */}
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        Page {participantsPage.page} of{" "}
                        {participantsPage.totalPages} ({participantsPage.total}{" "}
                        total)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-slate-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          <span>Prev</span>
                        </button>
                        <button
                          type="button"
                          disabled={page >= participantsPage.totalPages}
                          onClick={() =>
                            setPage((p) =>
                              Math.min(participantsPage.totalPages, p + 1)
                            )
                          }
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-slate-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <span>Next</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Spin History Log */}
                <section className="rounded-3xl border border-white/[0.08] bg-[#101521] p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                        <History className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Spin History
                        </h2>
                        <p className="text-xs text-slate-400">Recent winners</p>
                      </div>
                    </div>

                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearHistory}
                        className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto">
                    {history.length === 0 ? (
                      <div className="rounded-2xl border border-white/5 bg-[#07090E]/60 p-6 text-center text-xs text-slate-500">
                        No spins recorded yet.
                      </div>
                    ) : (
                      history.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-2xl border border-white/[0.08] bg-[#07090E]/75 px-3.5 py-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-bold text-amber-300">
                              {entry.winner}
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                entry.mode === "preset"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-emerald-500/15 text-emerald-300"
                              }`}
                            >
                              {entry.mode}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                            <span>
                              Pool: {entry.participantCount.toLocaleString()}
                            </span>
                            <span>
                              {new Date(entry.spunAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </>
          )
        )}
      </main>
    </div>
  );
}
