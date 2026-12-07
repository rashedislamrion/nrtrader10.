"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  Brain,
  CheckCircle2,
  GraduationCap,
  PieChart,
  Send,
  Shield,
  Zap,
} from "lucide-react";
import SpinWheel from "./SpinWheel";
import type { PublicSettings } from "@/lib/types";

interface LandingClientProps {
  settings: PublicSettings;
  initialSlices: string[];
  initialTotalParticipants: number;
}

const FEATURES = [
  {
    icon: Brain,
    title: "লজিক ভিত্তিক সিগন্যাল",
    description:
      "ট্রেড নেওয়ার কারণ—সাপোর্ট, রেজিস্ট্যান্স ও ট্রেন্ডলাইন চার্টসহ বুঝিয়ে দেওয়া হয়।",
  },
  {
    icon: GraduationCap,
    title: "নতুনদের জন্য সহজ",
    description:
      "ট্রেডিংয়ে একদম নতুন হলেও আমাদের গাইডলাইন দেখে সহজে শিখতে ও ট্রেড করতে পারবেন।",
  },
  {
    icon: Shield,
    title: "রিস্ক ম্যানেজমেন্ট",
    description:
      "লসের হাত থেকে বাঁচতে এবং অ্যাকাউন্ট সেফ রেখে প্রফিট ধরে রাখার সঠিক টিপস।",
  },
  {
    icon: PieChart,
    title: "ডেইলি মার্কেট আপডেট",
    description:
      "প্রতিদিন মার্কেট কোন দিকে যেতে পারে তার টেকনিক্যাল অ্যানালাইসিস ফ্রি আপডেট।",
  },
];

const CHECKLIST_ITEMS = [
  "প্রপার চার্ট অ্যানালাইসিস স্ক্রিনশট",
  "সঠিক Entry point, Stop Loss (SL) & Take Profit (TP)",
  "নিয়মিত সাপোর্ট ও নির্দেশিকা",
];

export default function LandingClient({
  settings,
  initialSlices,
  initialTotalParticipants,
}: LandingClientProps) {
  const [liveSettings, setLiveSettings] = useState<PublicSettings>(settings);

  useEffect(() => {
    setLiveSettings(settings);
  }, [settings]);

  const syncSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) return;
      const fresh = (await res.json()) as Partial<PublicSettings>;
      if (typeof fresh.spinnerEnabled === "boolean") {
        setLiveSettings((prev) => ({
          spinnerEnabled: fresh.spinnerEnabled ?? prev.spinnerEnabled,
          allowPublicEntry: fresh.allowPublicEntry ?? prev.allowPublicEntry,
          autoRedirectEnabled:
            fresh.autoRedirectEnabled ?? prev.autoRedirectEnabled,
          autoRedirectDelay: fresh.autoRedirectDelay ?? prev.autoRedirectDelay,
          telegramUrl: fresh.telegramUrl ?? prev.telegramUrl,
        }));
      }
    } catch {
      // Ignore transient network errors; keep current SSR settings
    }
  }, []);

  useEffect(() => {
    syncSettings();

    const onPageShow = () => {
      syncSettings();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncSettings();
      }
    };

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [syncSettings]);

  useEffect(() => {
    if (!liveSettings.autoRedirectEnabled) return;
    const delayMs = Math.max(1, liveSettings.autoRedirectDelay) * 1000;
    const timer = window.setTimeout(() => {
      window.location.assign(liveSettings.telegramUrl);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    liveSettings.autoRedirectEnabled,
    liveSettings.autoRedirectDelay,
    liveSettings.telegramUrl,
  ]);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07090E] text-white">
      {/* Subtle Matte Obsidian-Slate Depth, Champagne Gold & Steel-Blue Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#0C111C_0%,#07090E_68%)]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="absolute -top-40 left-1/2 h-[440px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.11),transparent_70%)] blur-2xl" />
        <div className="absolute top-[52%] left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.06),transparent_70%)] blur-3xl" />
      </div>

      <main className="relative z-10 mx-auto max-w-5xl px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-16">
        {/* Hero Section */}
        <header className="flex flex-col items-center text-center">
          {/* Brand Emblem */}
          <div className="mb-5 flex flex-col items-center gap-2">
            <div className="relative h-[68px] w-[68px] overflow-hidden rounded-2xl ring-1 ring-amber-400/45 shadow-[0_0_35px_rgba(245,158,11,0.22)]">
              <Image
                src="/logo.png"
                alt="nrtrader10"
                width={68}
                height={68}
                priority
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-xs font-bold tracking-[0.22em] text-amber-300/90 uppercase">
              nrtrader10
            </span>
          </div>

          {/* Top Pill Badge */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-4 py-1.5 text-xs font-medium text-amber-300 shadow-[0_0_25px_rgba(245,158,11,0.12)] sm:text-sm">
            <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>অন্ধভাবে নয়, লজিক দিয়ে ট্রেড শিখুন</span>
          </div>

          {/* H1 Headline */}
          <h1 className="mt-6 max-w-3xl text-3xl leading-[1.2] font-bold tracking-tight text-white sm:text-5xl lg:text-[52px]">
            শুধু সিগন্যাল নয়, সাথে জানুন{" "}
            <span className="bg-gradient-to-r from-[#FEF08A] via-[#F59E0B] to-[#D97706] bg-clip-text text-transparent">
              ট্রেড নেওয়ার আসল লজিক!
            </span>
          </h1>

          {/* Subheadline */}
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300/90 sm:text-base">
            অন্ধভাবে কপি না করে শিখুন এবং নিজে ট্রেড করে দীর্ঘমেয়াদী প্রফিটেবল
            ট্রেডার হন। প্রতিদিন ফ্রি সিগন্যাল ও চার্ট অ্যানালাইসিস আপডেট পেতে
            যুক্ত থাকুন।
          </p>

          {/* 3-Column Stats Bar */}
          <div className="mt-8 grid w-full max-w-2xl grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#101521]/90 px-2 py-4 shadow-lg backdrop-blur-sm sm:px-6 sm:py-5">
            <div className="px-2 text-center">
              <div className="text-xl font-bold text-amber-400 sm:text-2xl">
                ১০০%
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                লজিক ভিত্তিক
              </div>
            </div>
            <div className="px-2 text-center">
              <div className="text-xl font-bold text-amber-400 sm:text-2xl">
                ২৪/৭
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                মার্কেট সাপোর্ট
              </div>
            </div>
            <div className="px-2 text-center">
              <div className="text-xl font-bold text-amber-400 sm:text-2xl">
                ফ্রি
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                লার্নিং গাইড
              </div>
            </div>
          </div>

          {/* Primary CTA Button */}
          <div className="mt-7 flex flex-col items-center">
            <a
              href={liveSettings.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#FACC15] via-[#F59E0B] to-[#D97706] px-7 py-3.5 text-base font-bold text-[#07090E] shadow-[0_14px_38px_-10px_rgba(245,158,11,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] sm:px-9 sm:text-lg"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#07090E] text-[#38BDF8] ring-1 ring-[#38BDF8]/40 transition-transform group-hover:scale-105">
                <Send className="h-3.5 w-3.5 -translate-x-[0.5px] translate-y-[0.5px]" />
              </span>
              <span>টেলিগ্রাম গ্রুপে জয়েন করুন</span>
            </a>

            {/* Sub-CTA micro-text */}
            <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              <span>১০০% ফ্রি এক্সেস • কোনো চার্জ নেই</span>
            </div>
          </div>
        </header>

        {/* Admin-Controlled Spin-the-Wheel (Completely hidden when spinnerEnabled is OFF) */}
        {liveSettings.spinnerEnabled && (
          <SpinWheel
            initialSlices={initialSlices}
            initialTotalParticipants={initialTotalParticipants}
            allowPublicEntry={liveSettings.allowPublicEntry}
          />
        )}

        {/* Section: Why Join Our Channel */}
        <section className="mt-14 sm:mt-16">
          <h2 className="text-center text-xl font-bold text-white sm:text-2xl">
            কেন আমাদের চ্যানেলে যুক্ত হবেন?
          </h2>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-white/[0.08] bg-[#101521]/90 p-5 transition-colors duration-200 hover:border-amber-400/35"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/10 text-amber-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Studio Banner Showcase */}
        <section className="mt-10 sm:mt-12">
          <a
            href={liveSettings.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Join NR TRADER 10 Telegram Channel"
            className="group block overflow-hidden rounded-2xl border border-amber-400/25 bg-[#101521] shadow-[0_24px_70px_-20px_rgba(0,0,0,0.75)] transition-colors duration-300 hover:border-amber-400/45 sm:rounded-3xl"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              <Image
                src="/banner.jpg"
                alt="NR TRADER 10 Trading Studio"
                fill
                sizes="(max-width: 768px) 100vw, 1024px"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.015]"
              />
            </div>
          </a>
        </section>

        {/* Bottom Highlighted Box */}
        <section className="mt-10 rounded-2xl border border-amber-400/25 bg-[#101521]/95 p-5 shadow-[0_18px_60px_-24px_rgba(245,158,11,0.2)] sm:mt-12 sm:p-8">
          <div className="text-center">
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              অন্ধ সিগন্যাল ফলো করে লস বন্ধ করুন!
            </h2>
            <p className="mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-300/90 sm:text-sm">
              সাধারণ চ্যানেলে শুধু Buy/Sell দেওয়া হয়, শিখতে পারবেন না। আমরা
              বিশ্বাস করি: শিক্ষা + সঠিক লজিক = টেকসই প্রফিট।
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            {CHECKLIST_ITEMS.map((text) => (
              <div
                key={text}
                className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 text-sm text-slate-200 sm:text-[15px]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
                <span>{text}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-14 border-t border-white/10 pt-8 text-center text-xs text-slate-400">
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5">
            <span className="inline-flex items-center gap-2">
              <Image
                src="/logo.png"
                alt="nrtrader10"
                width={24}
                height={24}
                className="h-6 w-6 rounded-md object-cover ring-1 ring-amber-400/30"
              />
              <span>© 2026 nrtrader10. All Rights Reserved.</span>
            </span>
            <span aria-hidden="true">•</span>
            <a
              href="mailto:traderrapit1@gmail.com"
              className="text-amber-400/90 underline-offset-4 transition hover:text-amber-300 hover:underline"
            >
              traderrapit1@gmail.com
            </a>
          </p>
          <p className="mt-2 text-[11px] text-slate-500">
            ডিসক্লেইমার: ট্রেডিং ঝুঁকিপূর্ণ। আর্থিক সিদ্ধান্তের আগে নিজের
            বুদ্ধিমত্তা ব্যবহার করুন।
          </p>
        </footer>
      </main>
    </div>
  );
}
