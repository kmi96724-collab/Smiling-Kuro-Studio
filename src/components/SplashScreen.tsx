import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, Sparkles, Video } from "lucide-react";
import { ASSETS } from "../types";

interface SplashScreenProps {
  onEnter: (targetTab?: "tts" | "video" | "chat") => void;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onEnter }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });
  const ripplesRef = useRef<Ripple[]>([]);
  const [logoError, setLogoError] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let t = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      // Soft interactive sky-blue aura following pointer
      const glow = ctx.createRadialGradient(px * w, py * h, 10, px * w, py * h, Math.max(w, h) * 0.36);
      glow.addColorStop(0, "rgba(56, 189, 248, 0.16)");
      glow.addColorStop(0.5, "rgba(14, 165, 233, 0.05)");
      glow.addColorStop(1, "rgba(7, 13, 23, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Flowing acoustic ribbon waves
      const waveCount = 3;
      for (let wi = 0; wi < waveCount; wi++) {
        ctx.beginPath();
        const amp = 26 + wi * 14 + (py - 0.5) * 32;
        const baseY = h * (0.48 + (wi - 1) * 0.06);
        const freq = 0.0032 + wi * 0.0009;
        const speed = 0.018 + wi * 0.006;

        for (let x = 0; x <= w; x += 6) {
          const distFromPointer = Math.abs(x / w - px);
          const pointerBoost = Math.max(0, 1 - distFromPointer * 3.2) * 28;
          const y =
            baseY +
            Math.sin(x * freq + t * speed + wi * 1.4) * (amp + pointerBoost) * Math.sin((x / w) * Math.PI);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle =
          wi === 0
            ? "rgba(56, 189, 248, 0.36)"
            : wi === 1
            ? "rgba(125, 211, 252, 0.2)"
            : "rgba(14, 165, 233, 0.14)";
        ctx.lineWidth = wi === 0 ? 2 : 1.25;
        ctx.stroke();
      }

      // Click ripples
      const nextRipples: Ripple[] = [];
      for (const r of ripplesRef.current) {
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(125, 211, 252, ${r.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        const nr = { x: r.x, y: r.y, radius: r.radius + 4.8, alpha: r.alpha * 0.955 };
        if (nr.alpha > 0.02) nextRipples.push(nr);
      }
      ripplesRef.current = nextRipples;

      if (!reducedMotion) {
        t += 1;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerRef.current = {
      x: e.clientX / Math.max(window.innerWidth, 1),
      y: e.clientY / Math.max(window.innerHeight, 1),
    };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    ripplesRef.current.push({ x: e.clientX, y: e.clientY, radius: 14, alpha: 0.55 });
  };

  const triggerEnter = (tab?: "tts" | "video" | "chat") => {
    setLeaving(true);
    window.setTimeout(() => onEnter(tab), 280);
  };

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPos = document.body.style.position;
    const prevBodyInset = document.body.style.inset;
    const prevBodyWidth = document.body.style.width;
    const prevBodyHeight = document.body.style.height;
    const prevBodyTouch = document.body.style.touchAction;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevHtmlHeight = document.documentElement.style.height;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    window.scrollTo(0, 0);
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.height = "100%";
    document.documentElement.style.overscrollBehavior = "none";

    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.inset = "0";
    document.body.style.width = "100%";
    document.body.style.height = "100%";
    document.body.style.touchAction = "none";
    document.body.style.overscrollBehavior = "none";

    const blockScroll = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener("touchmove", blockScroll, { passive: false });
    window.addEventListener("wheel", blockScroll, { passive: false });

    return () => {
      window.removeEventListener("touchmove", blockScroll);
      window.removeEventListener("wheel", blockScroll);

      document.documentElement.style.overflow = prevHtmlOverflow;
      document.documentElement.style.height = prevHtmlHeight;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;

      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPos;
      document.body.style.inset = prevBodyInset;
      document.body.style.width = prevBodyWidth;
      document.body.style.height = prevBodyHeight;
      document.body.style.touchAction = prevBodyTouch;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, []);

  return (
    <div
      onPointerMove={handlePointerMove}
      onClick={handleCanvasClick}
      className={`fixed inset-0 z-50 flex h-full max-h-dvh w-screen flex-col items-center justify-center overflow-hidden overscroll-none touch-none select-none bg-[#070D17] text-[#E8F1FC] transition-all duration-300 ${
        leaving ? "scale-[1.02] opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Background image with measured dark scrim */}
      <img
        src={ASSETS.splashBg}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-35 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#070D17]/80 via-[#070D17]/55 to-[#070D17]/95 pointer-events-none" />

      {/* Interactive acoustic wave canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full pointer-events-none" />

      {/* Foreground hero content */}
      <main className="relative z-10 mx-auto flex max-w-3xl flex-col items-center overflow-hidden px-5 py-3 text-center animate-kuro-fade-up">
        <button
          type="button"
          onClick={() => triggerEnter("tts")}
          aria-label="Smiling Kuro Studio লোগো"
          className="group relative mb-5 sm:mb-7 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-[26px] sm:rounded-[30px]"
        >
          <span className="absolute -inset-2.5 sm:-inset-3 rounded-[34px] sm:rounded-[38px] border border-[#38BDF8]/30 animate-kuro-ripple pointer-events-none" />
          <div className="relative h-24 w-24 sm:h-32 sm:w-32 overflow-hidden rounded-[24px] sm:rounded-[28px] border border-[#38BDF8]/40 bg-[#0B1525] shadow-2xl shadow-[#0EA5E9]/20 animate-kuro-float transition-transform duration-200 group-hover:scale-105">
            {!logoError ? (
              <img
                src={ASSETS.logo}
                alt="Smiling Kuro Studio"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0EA5E9]/30 to-[#0B1525]">
                <Mic className="h-10 w-10 sm:h-12 sm:w-12 text-[#38BDF8]" />
              </div>
            )}
          </div>
        </button>

        <h1 className="font-display text-3xl sm:text-6xl font-bold tracking-tight text-white [text-wrap:balance]">
          Smiling <span className="text-[#38BDF8]">Kuro</span> Studio
        </h1>

        <p className="mt-3 sm:mt-4 max-w-xl text-sm sm:text-lg leading-relaxed text-[#B8CCE4]">
          যেকোনো বাংলা টেক্সট থেকে প্রাণবন্ত কণ্ঠস্বর, অ্যানিমেশন ভিডিও ও এআই স্ক্রিপ্ট তৈরি করুন একদম বিনামূল্যে এবং কোনো লিমিট ছাড়াই।
        </p>

        <div className="mt-3.5 sm:mt-5 flex flex-col sm:flex-row items-center justify-center gap-y-1 sm:gap-x-2.5 text-[11px] sm:text-sm text-[#7FA0C4]">
          <div className="flex items-center gap-2">
            <span>একাধিক বাংলা ভয়েস</span>
            <span aria-hidden="true">·</span>
            <span>ডাউনলোড ও শেয়ার</span>
          </div>
          <span className="hidden sm:inline" aria-hidden="true">·</span>
          <div className="flex items-center gap-2">
            <span>টেক্সট-টু-অ্যানিমেশন</span>
            <span aria-hidden="true">·</span>
            <span>ভয়েস কমান্ড</span>
          </div>
        </div>

        {/* Acoustic bar equalizer flourish */}
        <div className="mt-5 sm:mt-7 flex h-6 sm:h-7 items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
            <span
              key={idx}
              className="w-1 rounded-full bg-[#38BDF8]/85 animate-kuro-bar"
              style={{
                height: `${idx % 2 === 0 ? 20 : 12}px`,
                animationDelay: `${idx * 0.11}s`,
              }}
            />
          ))}
        </div>

        {/* Primary CTA */}
        <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => triggerEnter("tts")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-6 sm:px-7 py-3 sm:py-3.5 text-sm sm:text-base font-semibold text-[#04111F] transition-all duration-150 hover:bg-[#7DD3FC] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span>স্টুডিও শুরু করুন</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => triggerEnter("video")}
            className="inline-flex items-center gap-2 rounded-xl border border-[#243B5C] bg-[#0D1829]/85 px-4 sm:px-5 py-2.5 sm:py-3.5 text-xs sm:text-sm font-medium text-[#D6E6FA] transition-colors duration-150 hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Video className="h-4 w-4 text-[#38BDF8]" />
            <span>অ্যানিমেশন ভিডিও</span>
          </button>

          <button
            type="button"
            onClick={() => triggerEnter("chat")}
            className="inline-flex items-center gap-2 rounded-xl border border-[#243B5C] bg-[#0D1829]/85 px-4 sm:px-5 py-2.5 sm:py-3.5 text-xs sm:text-sm font-medium text-[#D6E6FA] transition-colors duration-150 hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[#38BDF8]" />
            <span>কুরো এআই</span>
          </button>
        </div>

        <p className="mt-4 sm:mt-6 text-[11px] sm:text-xs text-[#6482A3]">
          পর্দায় ক্লিক বা মাউস নাড়ালেই আকাশী সাউন্ড ওয়েভ সাড়া দেবে
        </p>
      </main>
    </div>
  );
};
