"use client";

import React, { useState } from "react";
import Image from "next/image";
import { ArrowRight, ShieldCheck } from "lucide-react";

interface AdminLoginProps {
  onSuccess: () => void;
}

export default function AdminLogin({ onSuccess }: AdminLoginProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Invalid password.");
        setLoading(false);
        return;
      }
      onSuccess();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07090E] px-4 py-10 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#101521] p-6 shadow-[0_25px_80px_-20px_rgba(245,158,11,0.18)] sm:p-8">
        <div className="mx-auto h-14 w-14 overflow-hidden rounded-2xl ring-1 ring-amber-400/40 shadow-[0_0_25px_rgba(245,158,11,0.2)]">
          <Image
            src="/logo.png"
            alt="nrtrader10"
            width={56}
            height={56}
            className="h-full w-full object-cover"
          />
        </div>

        <h1 className="mt-5 text-center text-2xl font-bold text-white">
          nrtrader10 Admin
        </h1>
        <p className="mt-1.5 text-center text-sm text-slate-400">
          Sign in to manage the spin wheel, winner controls, and Telegram
          redirect.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Admin Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              autoComplete="current-password"
              required
              className="mt-2 min-h-[48px] w-full rounded-xl border border-white/15 bg-[#07090E] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FACC15] via-[#F59E0B] to-[#D97706] px-6 py-3 text-sm font-bold text-[#07090E] shadow-[0_10px_28px_-8px_rgba(245,158,11,0.45)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{loading ? "Signing in..." : "Sign In"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-amber-400/80" />
          <span>Protected by HTTP-only signed session</span>
        </div>
      </div>
    </div>
  );
}
