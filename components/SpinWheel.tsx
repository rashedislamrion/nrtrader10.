"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Plus, Sparkles, Trophy, Users, X } from "lucide-react";
import { computeSpinTargetRotation } from "@/lib/spin";

interface SpinWheelProps {
  initialSlices: string[];
  initialTotalParticipants: number;
  allowPublicEntry: boolean;
}

interface SpinResponse {
  winner: string;
  sliceNames: string[];
  targetIndex: number;
  totalParticipants: number;
  error?: string;
}

const SLICE_PALETTE = [
  { bg: "#0B0F19", text: "#FEF08A" }, // Matte obsidian-graphite + champagne gold
  { bg: "#0F172A", text: "#F8FAFC" }, // Deep slate-blue + crisp white
  { bg: "#2B1B07", text: "#FCD34D" }, // Warm dark bronze-gold + gold
];

function getSliceColors(index: number, total: number) {
  let paletteIdx = index % SLICE_PALETTE.length;
  if (total > 1 && index === total - 1 && paletteIdx === 0) {
    paletteIdx = 1;
  }
  return SLICE_PALETTE[paletteIdx];
}

function truncateLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export default function SpinWheel({
  initialSlices,
  initialTotalParticipants,
  allowPublicEntry,
}: SpinWheelProps) {
  const [sliceNames, setSliceNames] = useState<string[]>(initialSlices);
  const [totalParticipants, setTotalParticipants] = useState<number>(
    initialTotalParticipants
  );
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [spinError, setSpinError] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [entryMessage, setEntryMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const [wheelSize, setWheelSize] = useState<number>(340);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotatorRef = useRef<HTMLDivElement | null>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const currentRotationRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  // Keep wheel slices synced on mount / tab visibility if not actively spinning
  useEffect(() => {
    let cancelled = false;
    const refreshParticipants = async () => {
      if (isSpinning) return;
      try {
        const res = await fetch("/api/participants", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          sliceNames?: string[];
          totalParticipants?: number;
        };
        if (Array.isArray(data.sliceNames)) {
          setSliceNames(data.sliceNames);
        }
        if (typeof data.totalParticipants === "number") {
          setTotalParticipants(data.totalParticipants);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    refreshParticipants();
    return () => {
      cancelled = true;
    };
  }, []);

  // Measure available width for crisp responsive Retina canvas (290px–440px)
  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;
      const parentWidth = containerRef.current.clientWidth;
      const vw = typeof window !== "undefined" ? window.innerWidth : 400;
      const maxCap = vw >= 768 ? 440 : vw >= 480 ? 380 : 340;
      const computed = Math.max(290, Math.min(maxCap, Math.floor(parentWidth - 8)));
      setWheelSize(computed);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    window.addEventListener("resize", updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  // Draw crisp high-DPI circular wheel
  const drawWheel = useCallback(
    (names: string[], size: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const outerRadius = size / 2 - 4;
      const rimWidth = Math.max(12, Math.round(size * 0.042));
      const wheelRadius = outerRadius - rimWidth;
      const hubRadius = Math.max(34, Math.round(size * 0.135));

      // Metallic gold outer rim
      const rimGrad = ctx.createLinearGradient(0, 0, size, size);
      rimGrad.addColorStop(0, "#FDE68A");
      rimGrad.addColorStop(0.28, "#F59E0B");
      rimGrad.addColorStop(0.55, "#B45309");
      rimGrad.addColorStop(0.8, "#FBBF24");
      rimGrad.addColorStop(1, "#D97706");

      ctx.beginPath();
      ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();

      // Subtle inner rim highlight
      ctx.beginPath();
      ctx.arc(cx, cy, outerRadius - 2, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Decorative rim studs
      const studCount = 24;
      const studRingR = wheelRadius + rimWidth / 2;
      for (let s = 0; s < studCount; s++) {
        const angle = -Math.PI / 2 + (s * Math.PI * 2) / studCount;
        const sx = cx + Math.cos(angle) * studRingR;
        const sy = cy + Math.sin(angle) * studRingR;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1.8, rimWidth * 0.16), 0, Math.PI * 2);
        ctx.fillStyle = s % 2 === 0 ? "#FFFBEB" : "#78350F";
        ctx.fill();
      }

      // Inner dark bezel line
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius + 1, 0, Math.PI * 2);
      ctx.strokeStyle = "#07090E";
      ctx.lineWidth = 2;
      ctx.stroke();

      const items = names.length > 0 ? names : ["অপেক্ষা করুন"];
      const N = items.length;
      const sliceRad = (Math.PI * 2) / N;

      // Dynamic radial font sizing based on slice count & wheel radius
      const arcHeightAtMid = sliceRad * (wheelRadius * 0.62);
      const baseFontSize =
        N <= 8
          ? 15
          : N <= 16
          ? 13
          : N <= 30
          ? 11
          : N <= 55
          ? 9.5
          : N <= 80
          ? 8
          : 7;
      const fontSize = Math.max(
        6.5,
        Math.min(baseFontSize * (size / 360), arcHeightAtMid * 0.56)
      );

      for (let i = 0; i < N; i++) {
        const startAngle = -Math.PI / 2 + i * sliceRad;
        const endAngle = startAngle + sliceRad;
        const { bg, text } = getSliceColors(i, N);

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelRadius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = bg;
        ctx.fill();

        // Crisp slice divider
        ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
        ctx.lineWidth = N > 60 ? 0.65 : 1.1;
        ctx.stroke();

        // Radial text along the slice centerline
        const midAngle = startAngle + sliceRad / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(midAngle);
        ctx.fillStyle = text;
        ctx.font = `600 ${fontSize.toFixed(1)}px var(--font-hind-siliguri), "Hind Siliguri", sans-serif`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";

        const textOuterR = wheelRadius - Math.max(10, size * 0.03);
        const textInnerR = hubRadius + Math.max(10, size * 0.03);
        const maxTextWidth = Math.max(24, textOuterR - textInnerR);
        const label = truncateLabel(ctx, items[i], maxTextWidth);

        ctx.fillText(label, textOuterR, 0);
        ctx.restore();
      }

      // Subtle inner radial shadow around center hub
      const innerShadow = ctx.createRadialGradient(
        cx,
        cy,
        hubRadius,
        cx,
        cy,
        hubRadius + 18
      );
      innerShadow.addColorStop(0, "rgba(0,0,0,0.45)");
      innerShadow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath();
      ctx.arc(cx, cy, hubRadius + 18, 0, Math.PI * 2);
      ctx.fillStyle = innerShadow;
      ctx.fill();
    },
    []
  );

  useEffect(() => {
    drawWheel(sliceNames, wheelSize);
  }, [sliceNames, wheelSize, drawWheel]);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  // Celebratory confetti inside the winner modal
  useEffect(() => {
    if (!winner) return;
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);

    const colors = ["#FACC15", "#F59E0B", "#FEF08A", "#38BDF8", "#FFFFFF"];
    const particles = Array.from({ length: 85 }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * 140,
      y: h * 0.45 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 11 - 3,
      size: Math.random() * 6 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.22,
      alpha: 1,
    }));

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.vx *= 0.99;
        p.rotation += p.vRot;
        p.alpha -= 0.008;
        if (p.alpha > 0 && p.y < h + 20) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      }
      if (alive) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [winner]);

  const handleSpin = async () => {
    if (isSpinning) return;
    setSpinError(null);
    setWinner(null);
    setIsSpinning(true);

    try {
      const res = await fetch("/api/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });
      const data = (await res.json()) as SpinResponse;

      if (!res.ok || !data.sliceNames || data.targetIndex < 0) {
        setSpinError(data.error || "স্পিন শুরু করা যায়নি।");
        setIsSpinning(false);
        return;
      }

      // Sync wheel slices with server response and redraw immediately
      setSliceNames(data.sliceNames);
      setTotalParticipants(data.totalParticipants);
      drawWheel(data.sliceNames, wheelSize);

      const startRotation = currentRotationRef.current;
      const finalRotation = computeSpinTargetRotation(
        startRotation,
        data.sliceNames.length,
        data.targetIndex,
        6
      );

      const durationMs = 5500;
      const startTime = performance.now();

      const animate = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        // Quartic ease-out
        const eased = 1 - Math.pow(1 - t, 4);
        const angle = startRotation + (finalRotation - startRotation) * eased;
        currentRotationRef.current = angle;

        if (rotatorRef.current) {
          rotatorRef.current.style.transform = `rotate3d(0, 0, 1, ${angle}deg)`;
        }

        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(animate);
        } else {
          currentRotationRef.current = finalRotation;
          setIsSpinning(false);
          setWinner(data.winner);
        }
      };

      animFrameRef.current = requestAnimationFrame(animate);
    } catch {
      setSpinError("নেটওয়ার্ক সমস্যা হয়েছে, আবার চেষ্টা করুন।");
      setIsSpinning(false);
    }
  };

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdding || isSpinning) return;
    const trimmed = newName.trim();
    if (!trimmed) {
      setEntryMessage({ type: "error", text: "আপনার নাম লিখুন।" });
      return;
    }

    setIsAdding(true);
    setEntryMessage(null);
    try {
      const res = await fetch("/api/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as {
        error?: string;
        sliceNames?: string[];
        totalParticipants?: number;
      };

      if (!res.ok) {
        setEntryMessage({
          type: "error",
          text: data.error || "নাম যোগ করা যায়নি।",
        });
      } else {
        if (data.sliceNames) setSliceNames(data.sliceNames);
        if (typeof data.totalParticipants === "number") {
          setTotalParticipants(data.totalParticipants);
        }
        setNewName("");
        setEntryMessage({
          type: "success",
          text: "আপনার নাম স্পিন হুইলে যুক্ত হয়েছে!",
        });
      }
    } catch {
      setEntryMessage({
        type: "error",
        text: "সংযোগে সমস্যা হয়েছে, আবার চেষ্টা করুন।",
      });
    } finally {
      setIsAdding(false);
    }
  };

  const hubPx = Math.max(68, Math.round(wheelSize * 0.26));

  return (
    <section
      aria-label="Spin the Wheel"
      className="mx-auto mt-8 w-full max-w-2xl rounded-3xl border border-amber-400/25 bg-[#101521]/95 p-5 shadow-[0_24px_80px_-20px_rgba(245,158,11,0.16)] backdrop-blur-md sm:mt-10 sm:p-7"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-300 sm:text-sm">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>লাকি স্পিন হুইল</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300">
          <Users className="h-3.5 w-3.5 text-amber-400" />
          <span>অংশগ্রহণকারী: {totalParticipants.toLocaleString("en-US")}</span>
        </div>
      </div>

      {/* Circular Wheel Container */}
      <div
        ref={containerRef}
        className="relative mx-auto flex w-full flex-col items-center justify-center pt-5 pb-3"
      >
        {/* 12 o'clock Golden Pointer Pin */}
        <div
          className="pointer-events-none relative z-20 -mb-5 flex flex-col items-center drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
          aria-hidden="true"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-100 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 shadow-lg sm:h-10 sm:w-10">
            <div className="h-2.5 w-2.5 rounded-full bg-amber-950/60" />
          </div>
          <div
            className="-mt-1.5 h-0 w-0"
            style={{
              borderLeft: "9px solid transparent",
              borderRight: "9px solid transparent",
              borderTop: "14px solid #FBBF24",
            }}
          />
        </div>

        {/* Wheel + Centered Hub */}
        <div
          className="relative flex items-center justify-center rounded-full shadow-[0_0_50px_rgba(245,158,11,0.22)]"
          style={{ width: wheelSize, height: wheelSize }}
        >
          <div
            ref={rotatorRef}
            className="will-change-transform"
            style={{
              width: wheelSize,
              height: wheelSize,
              transform: `rotate3d(0, 0, 1, ${currentRotationRef.current}deg)`,
            }}
          >
            <canvas
              ref={canvasRef}
              className="block rounded-full"
              aria-label="Participant spin wheel"
            />
          </div>

          {/* Centered Circular Hub Button */}
          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning || sliceNames.length === 0}
            aria-label="Spin the wheel"
            style={{ width: hubPx, height: hubPx }}
            className="group absolute z-10 flex cursor-pointer items-end justify-center overflow-hidden rounded-full border-[3px] border-amber-300 bg-[#07090E] shadow-[0_6px_22px_rgba(0,0,0,0.75)] transition-transform duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-75"
          >
            <Image
              src="/logo.png"
              alt="nrtrader10"
              fill
              sizes="140px"
              className="object-cover"
            />
            <span className="relative z-10 mb-1 rounded-full bg-[#07090E]/85 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/40 backdrop-blur-xs">
              {isSpinning ? "..." : "SPIN"}
            </span>
          </button>
        </div>
      </div>

      {/* Primary Spin Action Button */}
      <div className="mt-4 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning || sliceNames.length === 0}
          className="inline-flex min-h-[48px] w-full max-w-xs cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FACC15] via-[#F59E0B] to-[#D97706] px-7 py-3 text-base font-bold text-[#07090E] shadow-[0_10px_30px_-8px_rgba(245,158,11,0.45)] transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          <span>{isSpinning ? "হুইল ঘুরছে..." : "স্পিন করুন"}</span>
        </button>

        {spinError && (
          <p className="text-center text-sm font-medium text-rose-400">
            {spinError}
          </p>
        )}
      </div>

      {/* Public Participant Entry (Shown only when allowPublicEntry is ON) */}
      {allowPublicEntry && (
        <div className="mt-5 border-t border-white/10 pt-4">
          <form
            onSubmit={handleAddParticipant}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="আপনার নাম লিখুন..."
              maxLength={60}
              disabled={isAdding || isSpinning}
              className="min-h-[46px] flex-1 rounded-xl border border-white/15 bg-[#07090E]/90 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
            <button
              type="submit"
              disabled={isAdding || isSpinning}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-5 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{isAdding ? "যোগ হচ্ছে..." : "নাম যোগ করুন"}</span>
            </button>
          </form>

          {entryMessage && (
            <p
              className={`mt-2 text-center text-xs font-medium sm:text-left ${
                entryMessage.type === "success"
                  ? "text-emerald-400"
                  : "text-rose-400"
              }`}
            >
              {entryMessage.text}
            </p>
          )}
        </div>
      )}

      {/* Celebratory Winner Modal */}
      {winner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Winner announcement"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <canvas
            ref={confettiCanvasRef}
            className="pointer-events-none fixed inset-0 z-0"
          />
          <div className="animate-modal-pop relative z-10 w-full max-w-md rounded-3xl border border-amber-400/35 bg-[#101521] p-6 text-center shadow-[0_25px_80px_-15px_rgba(245,158,11,0.35)] sm:p-8">
            <button
              type="button"
              onClick={() => setWinner(null)}
              aria-label="Close winner modal"
              className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.25)]">
              <Trophy className="h-8 w-8" />
            </div>

            <p className="text-sm font-semibold tracking-wide text-amber-300">
              🎉 অভিনন্দন! আজকের বিজয়ী
            </p>
            <h3 className="mt-2 break-words bg-gradient-to-r from-[#FEF08A] via-[#F59E0B] to-[#D97706] bg-clip-text text-3xl font-bold text-transparent sm:text-4xl">
              {winner}
            </h3>
            <p className="mt-3 text-sm text-slate-300">
              nrtrader10 লাকি স্পিন হুইল থেকে নির্বাচিত হয়েছেন।
            </p>

            <button
              type="button"
              onClick={() => setWinner(null)}
              className="mt-6 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-[#FACC15] via-[#F59E0B] to-[#D97706] px-6 py-2.5 text-sm font-bold text-[#07090E] transition hover:brightness-110 active:scale-[0.98]"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
