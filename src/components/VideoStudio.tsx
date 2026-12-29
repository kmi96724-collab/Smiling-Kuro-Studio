import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  Download,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  ASSETS,
  type VideoAnimationId,
  type VideoAspect,
  type VideoScene,
  type VideoThemeId,
} from "../types";
import { downloadBlob, formatDuration, makeId, sanitizeFilename, shareMediaFile } from "../lib/audio";

interface VideoStudioProps {
  scriptSeedText: string;
  attachedAudioUrl: string;
  attachedAudioTitle: string;
  attachedAudioDuration: number;
  onSaveProject: (title: string, aspect: VideoAspect, theme: VideoThemeId, animation: VideoAnimationId, scenes: VideoScene[]) => void;
  onNotify: (msg: string, tone?: "info" | "success" | "error") => void;
}

const ASPECT_DIMS: Record<VideoAspect, { w: number; h: number; label: string }> = {
  "16:9": { w: 1280, h: 720, label: "ইউটিউব 16:9" },
  "9:16": { w: 720, h: 1280, label: "রিলস / শর্টস 9:16" },
  "1:1": { w: 960, h: 960, label: "স্কয়ার 1:1" },
};

const THEMES: Array<{ id: VideoThemeId; label: string; bgPreview?: string }> = [
  { id: "aurora", label: "আকাশী অরোরা", bgPreview: ASSETS.auroraBg },
  { id: "starlight", label: "রাতের নক্ষত্র", bgPreview: ASSETS.starlightBg },
  { id: "wave", label: "অ্যাকোস্টিক ওয়েভ" },
  { id: "minimal", label: "মিনিমাল স্টুডিও" },
];

const ANIMATIONS: Array<{ id: VideoAnimationId; label: string }> = [
  { id: "fade-up", label: "ফেড আপ" },
  { id: "typewriter", label: "টাইপরাইটার" },
  { id: "slide", label: "স্লাইড ইন" },
  { id: "focus", label: "সিনেমাটিক ফোকাস" },
];

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function splitScriptToScenes(raw: string): VideoScene[] {
  const cleaned = raw.trim();
  if (!cleaned) {
    return [
      {
        id: makeId("sc"),
        heading: "Smiling Kuro Studio",
        caption: "আপনার বাংলা স্ক্রিপ্ট থেকে সহজেই অ্যানিমেশন ভিডিও তৈরি করুন।",
        durationSec: 4,
      },
      {
        id: makeId("sc"),
        heading: "আকাশী কণ্ঠ ও ছন্দ",
        caption: "যেকোনো গল্প, কবিতা বা সংবাদ মুহূর্তেই হয়ে উঠবে দৃষ্টিনন্দন ভিডিও।",
        durationSec: 4,
      },
    ];
  }

  const parts = cleaned
    .split(/(?<=[।?!.\n])\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  const chunks = parts.length > 0 ? parts.slice(0, 8) : [cleaned];
  return chunks.map((line, idx) => ({
    id: makeId("sc"),
    heading: `দৃশ্য ${idx + 1}`,
    caption: line,
    durationSec: Math.max(3, Math.min(8, Math.ceil(line.length / 18))),
  }));
}

export const VideoStudio: React.FC<VideoStudioProps> = ({
  scriptSeedText,
  attachedAudioUrl,
  attachedAudioTitle,
  attachedAudioDuration,
  onSaveProject,
  onNotify,
}) => {
  const [title, setTitle] = useState("আমার বাংলা অ্যানিমেশন");
  const [aspect, setAspect] = useState<VideoAspect>("16:9");
  const [theme, setTheme] = useState<VideoThemeId>("aurora");
  const [animation, setAnimation] = useState<VideoAnimationId>("fade-up");
  const [useAudioTrack, setUseAudioTrack] = useState(Boolean(attachedAudioUrl));
  const [scenes, setScenes] = useState<VideoScene[]>(() => splitScriptToScenes(scriptSeedText));
  const [aiPrompt, setAiPrompt] = useState("");
  const [isPlanning, setIsPlanning] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);
  const [exportedUrl, setExportedUrl] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const auroraImgRef = useRef<HTMLImageElement | null>(null);
  const starlightImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const playStartWallRef = useRef(0);
  const playOffsetRef = useRef(0);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const loadImg = (src: string, target: React.MutableRefObject<HTMLImageElement | null>) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        target.current = img;
      };
      img.src = src;
    };
    loadImg(ASSETS.auroraBg, auroraImgRef);
    loadImg(ASSETS.starlightBg, starlightImgRef);
    loadImg(ASSETS.logo, logoImgRef);
  }, []);

  useEffect(() => {
    if (attachedAudioUrl) {
      setUseAudioTrack(true);
    }
  }, [attachedAudioUrl]);

  useEffect(() => {
    return () => {
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [exportedUrl]);

  const totalSceneDuration = useMemo(
    () => Math.max(1, scenes.reduce((sum, s) => sum + Math.max(2, s.durationSec), 0)),
    [scenes]
  );

  const totalDuration = useAudioTrack && attachedAudioDuration > 1 ? Math.max(totalSceneDuration, attachedAudioDuration) : totalSceneDuration;

  const drawFrame = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const clampedT = Math.max(0, Math.min(totalDuration, timeSec));

    // Background layer
    ctx.fillStyle = "#070D17";
    ctx.fillRect(0, 0, w, h);

    const drawCover = (img: HTMLImageElement, zoom = 1.04) => {
      const iw = img.naturalWidth || 16;
      const ih = img.naturalHeight || 9;
      const scale = Math.max(w / iw, h / ih) * (zoom + 0.03 * Math.sin(clampedT * 0.4));
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (w - dw) / 2 + Math.sin(clampedT * 0.25) * 14;
      const dy = (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    };

    if (theme === "aurora" && auroraImgRef.current) {
      drawCover(auroraImgRef.current);
      const scrim = ctx.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, "rgba(7, 13, 23, 0.52)");
      scrim.addColorStop(0.5, "rgba(7, 13, 23, 0.38)");
      scrim.addColorStop(1, "rgba(7, 13, 23, 0.82)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);
    } else if (theme === "starlight" && starlightImgRef.current) {
      drawCover(starlightImgRef.current);
      const scrim = ctx.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, "rgba(7, 13, 23, 0.48)");
      scrim.addColorStop(0.6, "rgba(7, 13, 23, 0.42)");
      scrim.addColorStop(1, "rgba(7, 13, 23, 0.86)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);
    } else if (theme === "wave") {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
      grad.addColorStop(0, "#0F294A");
      grad.addColorStop(0.55, "#091528");
      grad.addColorStop(1, "#050A14");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#0A1424");
      grad.addColorStop(1, "#060B14");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle floating sky-blue particles
    for (let i = 0; i < 18; i++) {
      const px = ((i * 197 + clampedT * (14 + (i % 5) * 6)) % (w + 40)) - 20;
      const py = ((i * 113 + Math.sin(clampedT * 0.8 + i) * 32) % h + h) % h;
      const r = 1.6 + (i % 3) * 1.1;
      ctx.fillStyle = `rgba(125, 211, 252, ${0.12 + (i % 4) * 0.05})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Acoustic wave ribbon (stronger in wave theme)
    const barCount = 34;
    const waveWidth = Math.min(w * 0.68, 620);
    const startX = (w - waveWidth) / 2;
    const barGap = 5;
    const barW = Math.max(3, (waveWidth - barGap * (barCount - 1)) / barCount);
    const waveBaseY = h * 0.79;
    for (let i = 0; i < barCount; i++) {
      const norm = i / barCount;
      const amp =
        (theme === "wave" ? 48 : 22) *
        Math.sin(norm * Math.PI) *
        (0.35 + 0.65 * Math.abs(Math.sin(clampedT * 4.2 + i * 0.45)));
      const bh = Math.max(4, amp);
      ctx.fillStyle = theme === "wave" ? "rgba(56, 189, 248, 0.75)" : "rgba(56, 189, 248, 0.36)";
      ctx.beginPath();
      ctx.roundRect(startX + i * (barW + barGap), waveBaseY - bh / 2, barW, bh, barW / 2);
      ctx.fill();
    }

    // Determine active scene scaled to totalDuration
    const scaleFactor = totalDuration / totalSceneDuration;
    let cursor = 0;
    let activeScene = scenes[scenes.length - 1] || { id: "0", heading: title, caption: "", durationSec: 4 };
    let localTime = 0;
    let localDur = Math.max(2, activeScene.durationSec * scaleFactor);

    for (const sc of scenes) {
      const dur = Math.max(2, sc.durationSec * scaleFactor);
      if (clampedT < cursor + dur) {
        activeScene = sc;
        localTime = clampedT - cursor;
        localDur = dur;
        break;
      }
      cursor += dur;
    }

    const enterProgress = Math.min(1, localTime / 0.55);
    const exitProgress = Math.min(1, Math.max(0, (localDur - localTime) / 0.4));
    const easeOut = 1 - Math.pow(1 - enterProgress, 3);
    const alpha = Math.min(easeOut, exitProgress);

    let offsetY = 0;
    let offsetX = 0;
    let textScale = 1;
    let visibleCaption = activeScene.caption;

    if (animation === "fade-up") {
      offsetY = (1 - easeOut) * 26;
    } else if (animation === "slide") {
      offsetX = (1 - easeOut) * -60;
    } else if (animation === "focus") {
      textScale = 0.94 + easeOut * 0.06;
    } else if (animation === "typewriter") {
      const charRatio = Math.min(1, localTime / Math.max(0.9, localDur * 0.62));
      const count = Math.ceil(activeScene.caption.length * charRatio);
      visibleCaption = activeScene.caption.slice(0, count);
    }

    // Top studio watermark brand mark
    ctx.save();
    ctx.globalAlpha = 0.85;
    if (logoImgRef.current) {
      const lSize = Math.round(Math.min(w, h) * 0.058);
      ctx.beginPath();
      ctx.roundRect(42, 34, lSize, lSize, 10);
      ctx.clip();
      ctx.drawImage(logoImgRef.current, 42, 34, lSize, lSize);
    }
    ctx.restore();

    ctx.save();
    ctx.font = `600 ${Math.round(Math.min(w, h) * 0.026)}px "Plus Jakarta Sans", "Hind Siliguri", sans-serif`;
    ctx.fillStyle = "rgba(232, 241, 252, 0.82)";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const lSize = Math.round(Math.min(w, h) * 0.058);
    ctx.fillText("Smiling Kuro Studio", 42 + lSize + 14, 34 + lSize / 2);
    ctx.restore();

    // Scene Heading + Caption
    ctx.save();
    ctx.translate(w / 2 + offsetX, h * 0.44 + offsetY);
    ctx.scale(textScale, textScale);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const headingSize = Math.round(Math.min(w, h) * 0.036);
    ctx.font = `600 ${headingSize}px "Hind Siliguri", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#7DD3FC";
    ctx.fillText(activeScene.heading, 0, -Math.min(w, h) * 0.14);

    const captionSize = Math.round(Math.min(w, h) * (aspect === "9:16" ? 0.056 : 0.05));
    ctx.font = `700 ${captionSize}px "Hind Siliguri", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(4, 14, 28, 0.72)";
    ctx.shadowBlur = 18;

    const lines = wrapTextLines(ctx, visibleCaption, w * 0.78);
    const lineHeight = captionSize * 1.48;
    const totalTextH = lines.length * lineHeight;
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, 0, -totalTextH / 2 + lineHeight / 2 + idx * lineHeight + 16);
    });
    ctx.restore();

    // Bottom progress bar
    const progressRatio = totalDuration > 0 ? clampedT / totalDuration : 0;
    const pBarW = w - 84;
    const pBarY = h - 38;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.roundRect(42, pBarY, pBarW, 4, 2);
    ctx.fill();

    ctx.fillStyle = "#38BDF8";
    ctx.beginPath();
    ctx.roundRect(42, pBarY, Math.max(6, pBarW * progressRatio), 4, 2);
    ctx.fill();
  };

  // Keep canvas synced during idle or playing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = ASPECT_DIMS[aspect];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!isPlaying && !isExporting) {
      drawFrame(ctx, w, h, currentTime);
      return;
    }

    if (isExporting) return;

    let rafId = 0;
    const tick = () => {
      const elapsed = playOffsetRef.current + (performance.now() - playStartWallRef.current) / 1000;
      if (elapsed >= totalDuration) {
        setCurrentTime(totalDuration);
        setIsPlaying(false);
        drawFrame(ctx, w, h, totalDuration);
        if (previewAudioRef.current) previewAudioRef.current.pause();
        return;
      }
      setCurrentTime(elapsed);
      drawFrame(ctx, w, h, elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  });

  const togglePlay = async () => {
    if (isExporting) return;
    if (isPlaying) {
      setIsPlaying(false);
      previewAudioRef.current?.pause();
    } else {
      const startAt = currentTime >= totalDuration - 0.1 ? 0 : currentTime;
      setCurrentTime(startAt);
      playOffsetRef.current = startAt;
      playStartWallRef.current = performance.now();
      if (useAudioTrack && attachedAudioUrl && previewAudioRef.current) {
        previewAudioRef.current.currentTime = startAt;
        try {
          await previewAudioRef.current.play();
        } catch {
          // ignore autoplay restriction
        }
      }
      setIsPlaying(true);
    }
  };

  const resetPreview = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    playOffsetRef.current = 0;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
  };

  const handlePlanScenesWithAi = async () => {
    const prompt = aiPrompt.trim() || scriptSeedText.trim();
    if (!prompt) {
      onNotify("দৃশ্য তৈরির জন্য একটি বিষয় বা স্ক্রিপ্ট লিখুন।", "error");
      return;
    }
    setIsPlanning(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "video-scenes", prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "দৃশ্য তৈরি ব্যর্থ হয়েছে।");

      const parsed = data.result as {
        title?: string;
        scenes?: Array<{ heading?: string; caption?: string; durationSec?: number }>;
      };

      if (parsed?.title) setTitle(parsed.title);
      if (Array.isArray(parsed?.scenes) && parsed.scenes.length > 0) {
        setScenes(
          parsed.scenes.map((sc, i) => ({
            id: makeId("sc"),
            heading: sc.heading || `দৃশ্য ${i + 1}`,
            caption: sc.caption || "",
            durationSec: Math.max(3, Math.min(10, Number(sc.durationSec) || 4)),
          }))
        );
        resetPreview();
        onNotify("কুরো এআই দিয়ে ভিডিও দৃশ্য সাজানো হয়েছে!", "success");
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "এআই দৃশ্য তৈরি ব্যর্থ হয়েছে।", "error");
    } finally {
      setIsPlanning(false);
    }
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      onNotify("আপনার ব্রাউজারে ভিডিও এক্সপোর্ট সাপোর্ট করে না। অনুগ্রহ করে Chrome বা Edge ব্যবহার করুন।", "error");
      return;
    }

    setIsPlaying(false);
    setIsExporting(true);
    setExportProgress(0);

    try {
      const { w, h } = ASPECT_DIMS[aspect];
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context missing");

      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      let audioEl: HTMLAudioElement | null = null;
      let audioCtx: AudioContext | null = null;

      if (useAudioTrack && attachedAudioUrl) {
        try {
          audioEl = new Audio(attachedAudioUrl);
          audioEl.crossOrigin = "anonymous";
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtx = new AudioCtx();
          const source = audioCtx.createMediaElementSource(audioEl);
          const dest = audioCtx.createMediaStreamDestination();
          source.connect(dest);
          const audioTrack = dest.stream.getAudioTracks()[0];
          if (audioTrack) tracks.push(audioTrack);
        } catch {
          audioEl = null;
        }
      }

      const combinedStream = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
        ? "video/webm;codecs=vp8,opus"
        : "video/webm";

      const recorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start(100);
      if (audioEl) {
        await audioCtx?.resume();
        void audioEl.play();
      }

      const startWall = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const elapsed = (performance.now() - startWall) / 1000;
          drawFrame(ctx, w, h, elapsed);
          setExportProgress(Math.min(100, Math.round((elapsed / totalDuration) * 100)));
          if (elapsed >= totalDuration) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      if (audioEl) {
        audioEl.pause();
        audioEl.src = "";
      }
      await audioCtx?.close().catch(() => {});

      const blob = await donePromise;
      setExportedBlob(blob);
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
      const url = URL.createObjectURL(blob);
      setExportedUrl(url);
      onNotify("অ্যানিমেশন ভিডিও (WebM) তৈরি সম্পন্ন হয়েছে!", "success");
    } catch (err) {
      console.error("Video export failed:", err);
      onNotify("ভিডিও এক্সপোর্ট করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।", "error");
    } finally {
      setIsExporting(false);
    }
  };

  const updateScene = (id: string, patch: Partial<VideoScene>) => {
    setScenes((prev) => prev.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)));
  };

  const addScene = () => {
    setScenes((prev) => [
      ...prev,
      {
        id: makeId("sc"),
        heading: `দৃশ্য ${prev.length + 1}`,
        caption: "নতুন দৃশ্যের বাংলা লেখা এখানে লিখুন।",
        durationSec: 4,
      },
    ]);
  };

  const removeScene = (id: string) => {
    setScenes((prev) => (prev.length > 1 ? prev.filter((sc) => sc.id !== id) : prev));
  };

  return (
    <div className="space-y-6 animate-kuro-fade-up">
      {attachedAudioUrl && (
        <audio ref={previewAudioRef} src={attachedAudioUrl} preload="metadata" />
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
            টেক্সট-টু-অ্যানিমেশন ভিডিও স্টুডিও
          </h2>
          <p className="mt-1 text-sm text-[#8CA8C8]">
            সম্পূর্ণ বিনামূল্যে আপনার বাংলা লেখা ও ভয়েসওভার থেকে সরাসরি অ্যানিমেশন ভিডিও (WebM) তৈরি ও ডাউনলোড করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSaveProject(title, aspect, theme, animation, scenes)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#243B5C] bg-[#0D1829] px-4 py-2.5 text-sm font-medium text-[#D6E6FA] transition-colors hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="h-4 w-4 text-[#38BDF8]" />
          <span>প্রজেক্ট সেভ করুন</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Live Canvas Preview & Export */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-4 sm:p-5">
            <div className="flex items-center justify-center rounded-xl bg-[#050A13] p-2 overflow-hidden">
              <canvas
                ref={canvasRef}
                className={`rounded-lg max-h-[430px] w-auto max-w-full ${
                  aspect === "9:16" ? "aspect-[9/16]" : aspect === "1:1" ? "aspect-square" : "aspect-video"
                }`}
              />
            </div>

            {/* Playback & Export Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={isExporting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#04111F] hover:bg-[#7DD3FC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isPlaying ? "পজ" : "প্রিভিউ প্লে"}</span>
                </button>
                <button
                  type="button"
                  onClick={resetPreview}
                  disabled={isExporting}
                  aria-label="শুরু থেকে দেখুন"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#243B5C] bg-[#101E33] text-[#B8CCE4] hover:border-[#38BDF8] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <span className="ml-1 font-mono-num text-xs text-[#8CA8C8]">
                  {formatDuration(currentTime)} / {formatDuration(totalDuration)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleExportVideo}
                disabled={isExporting}
                className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-4 py-2 text-sm font-semibold text-[#7DD3FC] hover:bg-[#38BDF8] hover:text-[#04111F] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="font-mono-num">রেন্ডার হচ্ছে {exportProgress}%</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>ভিডিও তৈরি ও এক্সপোর্ট</span>
                  </>
                )}
              </button>
            </div>

            {isExporting && (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#15253E]">
                <div
                  className="h-full bg-[#38BDF8] transition-all duration-150"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            )}

            {/* Ready Exported Video Actions */}
            {exportedBlob && exportedUrl && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#224268] bg-[#0F2038] px-4 py-3">
                <div className="text-xs sm:text-sm text-[#D6E6FA]">
                  <span className="font-semibold text-white">ভিডিও তৈরি সম্পন্ন</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono-num">{(exportedBlob.size / (1024 * 1024)).toFixed(2)} MB WebM</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadBlob(exportedBlob, `${sanitizeFilename(title)}.webm`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#04111F] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await shareMediaFile(
                        exportedBlob,
                        `${sanitizeFilename(title)}.webm`,
                        title,
                        `Smiling Kuro Studio দিয়ে তৈরি বাংলা অ্যানিমেশন ভিডিও: ${title}`
                      );
                      if (res === "downloaded") onNotify("ভিডিওটি ডাউনলোড করা হয়েছে শেয়ার করার জন্য।", "info");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B4970] bg-[#142945] px-3 py-1.5 text-xs font-medium text-[#D6E6FA] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>শেয়ার</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Style Options Row */}
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#8CA8C8] mb-2">ভিডিও সাইজ (অনুপাত)</label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(ASPECT_DIMS) as VideoAspect[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAspect(key)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        aspect === key
                          ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : "border-[#1A2D49] bg-[#091220] text-[#9AB4D3] hover:text-white"
                      }`}
                    >
                      {ASPECT_DIMS[key].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#8CA8C8] mb-2">টেক্সট অ্যানিমেশন</label>
                <div className="flex flex-wrap gap-1.5">
                  {ANIMATIONS.map((an) => (
                    <button
                      key={an.id}
                      type="button"
                      onClick={() => setAnimation(an.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        animation === an.id
                          ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : "border-[#1A2D49] bg-[#091220] text-[#9AB4D3] hover:text-white"
                      }`}
                    >
                      {an.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8CA8C8] mb-2">ব্যাকগ্রাউন্ড থিম</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`group overflow-hidden rounded-xl border text-left transition-colors cursor-pointer ${
                      theme === t.id ? "border-[#38BDF8]" : "border-[#1A2D49] hover:border-[#2C4A73]"
                    }`}
                  >
                    <div className="relative h-12 w-full bg-[#091528]">
                      {t.bgPreview ? (
                        <img
                          src={t.bgPreview}
                          alt={t.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : t.id === "wave" ? (
                        <div className="h-full w-full bg-gradient-to-br from-[#0EA5E9]/35 via-[#091528] to-[#050A14]" />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-br from-[#122036] to-[#060B14]" />
                      )}
                    </div>
                    <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#D6E6FA] truncate">
                      {t.label}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Attached Voiceover Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#172842] pt-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Volume2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">
                    {attachedAudioUrl
                      ? `ভয়েসওভার সংযুক্ত: ${attachedAudioTitle || "তৈরি করা বাংলা অডিও"}`
                      : "কোনো ভয়েসওভার সংযুক্ত নেই (আগে ভয়েস স্টুডিওতে অডিও তৈরি করুন)"}
                  </p>
                </div>
              </div>
              {attachedAudioUrl && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={useAudioTrack}
                  onClick={() => setUseAudioTrack(!useAudioTrack)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                    useAudioTrack ? "bg-[#38BDF8]" : "bg-[#1E3352]"
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white transition-transform duration-150 ${
                      useAudioTrack ? "translate-x-[22px]" : "translate-x-0.5"
                    }`}
                  />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: AI Scene Generator & Scene Editor */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-3">
            <label className="block text-sm font-semibold text-white">ভিডিও শিরোনাম</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ভিডিওর নাম লিখুন..."
              className="w-full rounded-xl border border-[#1B2E4B] bg-[#070E1A] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            />

            <div className="pt-2 border-t border-[#172842]">
              <label className="block text-xs font-medium text-[#8CA8C8] mb-2">
                এআই দিয়ে স্বয়ংক্রিয় দৃশ্য তৈরি করুন
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="যেমন: বৃষ্টির দিনের ছোট গল্প..."
                  className="flex-1 min-w-0 rounded-xl border border-[#1B2E4B] bg-[#070E1A] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-[#4F6B8C] focus:border-[#38BDF8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handlePlanScenesWithAi}
                  disabled={isPlanning}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#04111F] hover:bg-[#7DD3FC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  <span>সাজান</span>
                </button>
              </div>
              {scriptSeedText && (
                <button
                  type="button"
                  onClick={() => {
                    setScenes(splitScriptToScenes(scriptSeedText));
                    resetPreview();
                    onNotify("ভয়েস স্টুডিওর লেখা দৃশ্যে যুক্ত করা হয়েছে।", "info");
                  }}
                  className="mt-2 text-xs font-medium text-[#7DD3FC] hover:text-white cursor-pointer"
                >
                  ভয়েস স্টুডিওর বর্তমান লেখা থেকে দৃশ্য নিন
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">দৃশ্য তালিকা ({scenes.length})</h3>
              <button
                type="button"
                onClick={addScene}
                className="inline-flex items-center gap-1 rounded-lg border border-[#243B5C] bg-[#101E33] px-2.5 py-1 text-xs font-medium text-[#D6E6FA] hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>নতুন দৃশ্য</span>
              </button>
            </div>

            <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {scenes.map((sc, idx) => (
                <div key={sc.id} className="rounded-xl border border-[#1A2D49] bg-[#091220] p-3.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs text-[#38BDF8]">{String(idx + 1).padStart(2, "0")}.</span>
                    <input
                      type="text"
                      value={sc.heading}
                      onChange={(e) => updateScene(sc.id, { heading: e.target.value })}
                      className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-white focus:outline-none border-b border-transparent focus:border-[#38BDF8]"
                    />
                    <input
                      type="number"
                      min={2}
                      max={15}
                      value={sc.durationSec}
                      onChange={(e) =>
                        updateScene(sc.id, { durationSec: Math.max(2, Math.min(15, Number(e.target.value) || 3)) })
                      }
                      aria-label="সময় (সেকেন্ড)"
                      className="w-12 rounded-md border border-[#1E3352] bg-[#0C1627] px-1.5 py-0.5 text-center font-mono-num text-xs text-[#B8CCE4]"
                    />
                    <span className="text-[11px] text-[#6E8EB0]">সে.</span>
                    <button
                      type="button"
                      onClick={() => removeScene(sc.id)}
                      disabled={scenes.length <= 1}
                      aria-label="দৃশ্য মুছুন"
                      className="text-[#6E8EB0] hover:text-rose-300 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <textarea
                    value={sc.caption}
                    onChange={(e) => updateScene(sc.id, { caption: e.target.value })}
                    rows={2}
                    className="w-full resize-none rounded-lg border border-[#182B47] bg-[#060D18] p-2 text-xs leading-relaxed text-[#E2EEFC] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
