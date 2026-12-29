import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, Share2, Video, Volume2, VolumeX } from "lucide-react";
import { formatDuration } from "../lib/audio";

interface WaveformPlayerProps {
  audioUrl: string;
  title: string;
  voiceLabel: string;
  durationHint?: number;
  onDownload: () => void;
  onShare: () => void;
  onSendToVideo?: () => void;
  audioRefExternal?: React.MutableRefObject<HTMLAudioElement | null>;
}

const SPEEDS = [0.75, 1, 1.25, 1.5];

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  audioUrl,
  title,
  voiceLabel,
  durationHint = 0,
  onDownload,
  onShare,
  onSendToVideo,
  audioRefExternal,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxAudioRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef<string>("");

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (audioRefExternal) {
      audioRefExternal.current = audioRef.current;
    }
  });

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(durationHint);
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [audioUrl, durationHint, playbackRate]);

  // Real-time canvas waveform visualizer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const bars = 46;
    const dataArray = new Uint8Array(64);
    let phase = 0;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(200, Math.floor(rect.width * dpr));
      const targetH = Math.max(48, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      let hasLiveFreq = false;
      if (isPlaying && analyserRef.current) {
        analyserRef.current.getByteFrequencyData(dataArray);
        hasLiveFreq = true;
      }

      const gap = 4;
      const barW = Math.max(2.5, (w - gap * (bars - 1)) / bars);
      const progress = duration > 0 ? currentTime / duration : 0;

      for (let i = 0; i < bars; i++) {
        const x = i * (barW + gap);
        const norm = i / bars;
        let level: number;

        if (hasLiveFreq) {
          const bin = Math.min(dataArray.length - 1, Math.floor(norm * 36));
          level = Math.max(0.14, dataArray[bin] / 255);
        } else {
          // Calm acoustic silhouette based on harmonic envelope
          const base =
            0.22 +
            0.52 * Math.abs(Math.sin(i * 0.42 + 0.7)) * (0.45 + 0.55 * Math.sin(norm * Math.PI));
          level = isPlaying ? Math.max(0.14, base * (0.65 + 0.35 * Math.sin(phase + i * 0.5))) : base * 0.7;
        }

        const barH = Math.max(5, level * (h - 10));
        const y = (h - barH) / 2;

        ctx.fillStyle = norm <= progress ? "#38BDF8" : "rgba(125, 211, 252, 0.24)";
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, barW / 2);
        ctx.fill();
      }

      if (isPlaying) {
        phase += 0.14;
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, currentTime, duration, audioUrl]);

  const ensureAudioGraph = () => {
    const el = audioRef.current;
    if (!el || sourceConnectedRef.current === audioUrl) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!ctxAudioRef.current) {
        ctxAudioRef.current = new AudioCtx();
      }
      if (ctxAudioRef.current.state === "suspended") {
        void ctxAudioRef.current.resume();
      }
      if (!analyserRef.current) {
        const analyser = ctxAudioRef.current.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        const source = ctxAudioRef.current.createMediaElementSource(el);
        source.connect(analyser);
        analyser.connect(ctxAudioRef.current.destination);
        analyserRef.current = analyser;
      }
      sourceConnectedRef.current = audioUrl;
    } catch {
      // Fallback visualizer runs without Web Audio analyser if blocked
    }
  };

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else {
      ensureAudioGraph();
      try {
        await el.play();
      } catch (err) {
        console.error("Audio play failed:", err);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    const next = Number(e.target.value);
    if (el && Number.isFinite(next)) {
      el.currentTime = next;
      setCurrentTime(next);
    }
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackRate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !muted;
    setMuted(!muted);
  };

  return (
    <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5">
      <audio
        ref={(node) => {
          audioRef.current = node;
          if (audioRefExternal) audioRefExternal.current = node;
        }}
        src={audioUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-white">{title}</h3>
          <p className="mt-0.5 text-xs text-[#7FA0C4]">
            <span>{voiceLabel}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono-num">{formatDuration(currentTime)} / {formatDuration(duration)}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>WAV 24kHz</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleSpeed}
            title="প্লেব্যাক গতি পরিবর্তন"
            className="rounded-lg border border-[#243B5C] bg-[#101E33] px-2.5 py-1.5 font-mono-num text-xs font-medium text-[#B8CCE4] transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {playbackRate}x
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "শব্দ চালু করুন" : "শব্দ বন্ধ করুন"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#243B5C] bg-[#101E33] text-[#B8CCE4] transition-colors hover:border-[#38BDF8]/60 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Interactive waveform + play button */}
      <div className="mt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "পজ করুন" : "প্লে করুন"}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#38BDF8] text-[#04111F] transition-transform duration-150 hover:bg-[#7DD3FC] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-0.5" />}
        </button>

        <div className="relative flex-1 min-w-0">
          <canvas ref={canvasRef} className="h-14 w-full" />
          <input
            type="range"
            min={0}
            max={Math.max(duration, 0.1)}
            step={0.05}
            value={Math.min(currentTime, Math.max(duration, 0.1))}
            onChange={handleSeek}
            aria-label="অডিও পজিশন"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#172842] pt-4">
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs sm:text-sm font-semibold text-[#04111F] transition-colors hover:bg-[#7DD3FC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>ডাউনলোড WAV</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="inline-flex items-center gap-2 rounded-lg border border-[#243B5C] bg-[#101E33] px-4 py-2 text-xs sm:text-sm font-medium text-[#D6E6FA] transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share2 className="h-4 w-4 text-[#38BDF8]" />
          <span>শেয়ার করুন</span>
        </button>

        {onSendToVideo && (
          <button
            type="button"
            onClick={onSendToVideo}
            className="inline-flex items-center gap-2 rounded-lg border border-[#243B5C] bg-[#101E33] px-4 py-2 text-xs sm:text-sm font-medium text-[#D6E6FA] transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Video className="h-4 w-4 text-[#38BDF8]" />
            <span>ভিডিওতে যুক্ত করুন</span>
          </button>
        )}
      </div>
    </div>
  );
};
