import React, { useRef } from "react";
import {
  Download,
  FileJson,
  HardDrive,
  Play,
  Share2,
  Trash2,
  Upload,
  Video,
  Volume2,
} from "lucide-react";
import type { GeneratedAudioItem, SavedVideoProject } from "../types";
import { formatBanglaDate, formatDuration } from "../lib/audio";

interface SavedLibraryProps {
  audioItems: GeneratedAudioItem[];
  videoProjects: SavedVideoProject[];
  onPlaySavedAudio: (item: GeneratedAudioItem) => void;
  onDownloadSavedAudio: (item: GeneratedAudioItem) => void;
  onShareSavedAudio: (item: GeneratedAudioItem) => void;
  onDeleteSavedAudio: (id: string) => void;
  onOpenSavedVideo: (project: SavedVideoProject) => void;
  onDeleteSavedVideo: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const SavedLibrary: React.FC<SavedLibraryProps> = ({
  audioItems,
  videoProjects,
  onPlaySavedAudio,
  onDownloadSavedAudio,
  onShareSavedAudio,
  onDeleteSavedAudio,
  onOpenSavedVideo,
  onDeleteSavedVideo,
  onExportBackup,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-6 animate-kuro-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            সংরক্ষিত লাইব্রেরি ও ব্যাকআপ
          </h2>
          <p className="mt-1 text-sm text-[#8CA8C8]">
            আপনার তৈরি করা অডিও এবং ভিডিও স্ক্রিপ্টগুলো ব্রাউজারে সংরক্ষিত থাকে। যেকোনো সময় ব্যাকআপ ডাউনলোড বা ইমপোর্ট করতে পারবেন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#04111F] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileJson className="h-4 w-4" />
            <span>ব্যাকআপ এক্সপোর্ট</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#243B5C] bg-[#0D1829] px-4 py-2.5 text-sm font-medium text-[#D6E6FA] hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-[#38BDF8]" />
            <span>ব্যাকআপ ইমপোর্ট</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportBackup(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Honest Local Storage Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E3352] bg-[#0A1424] px-4 py-3 text-xs sm:text-sm text-[#9CB8D8]">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-4 w-4 shrink-0 text-[#38BDF8]" />
          <span>
            ডেটা আপনার এই ডিভাইসের ব্রাউজারে সম্পূর্ণ নিরাপদে সংরক্ষিত হয়। অন্য ডিভাইসে নিতে “ব্যাকআপ এক্সপোর্ট” করে Google Drive বা ফোনে সেভ রাখুন।
          </span>
        </div>
        <div className="text-xs text-[#7FA0C4] font-mono-num whitespace-nowrap">
          {audioItems.length} অডিও · {videoProjects.length} ভিডিও
        </div>
      </div>

      {/* Saved Audios */}
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Volume2 className="h-5 w-5 text-[#38BDF8]" />
          <span>সংরক্ষিত বাংলা ভয়েস ({audioItems.length})</span>
        </h3>

        {audioItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#1E3352] bg-[#091220] px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#B8CCE4]">এখনো কোনো অডিও সেভ করা হয়নি</p>
            <p className="mt-1 text-xs text-[#6B8AAE]">
              ভয়েস স্টুডিওতে অডিও তৈরি করে “লাইব্রেরিতে সেভ” বাটনে ক্লিক করলে এখানে জমা হবে।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {audioItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#1E3352] bg-[#0C1627] p-4 transition-colors hover:border-[#2C4B75]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="truncate text-base font-semibold text-white">{item.title}</h4>
                    <span className="shrink-0 font-mono-num text-xs text-[#7DD3FC]">
                      {formatDuration(item.durationSec)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#7FA0C4]">
                    <span>{item.voiceName}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.styleLabel}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{formatBanglaDate(item.createdAt)}</span>
                  </p>
                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#B8CCE4]">
                    {item.text}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#172842] pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPlaySavedAudio(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#04111F] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>শুনুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadSavedAudio(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#243B5C] bg-[#101E33] px-2.5 py-1.5 text-xs text-[#D6E6FA] hover:border-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>WAV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareSavedAudio(item)}
                      aria-label="শেয়ার করুন"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#243B5C] bg-[#101E33] text-[#38BDF8] hover:border-[#38BDF8] cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteSavedAudio(item.id)}
                    aria-label="মুছে ফেলুন"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7192B5] hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Video Projects */}
      <section className="space-y-3 pt-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Video className="h-5 w-5 text-[#38BDF8]" />
          <span>সংরক্ষিত অ্যানিমেশন ভিডিও প্রজেক্ট ({videoProjects.length})</span>
        </h3>

        {videoProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#1E3352] bg-[#091220] px-6 py-9 text-center">
            <p className="text-sm font-medium text-[#B8CCE4]">এখনো কোনো ভিডিও প্রজেক্ট সেভ করা হয়নি</p>
            <p className="mt-1 text-xs text-[#6B8AAE]">
              অ্যানিমেশন ভিডিও স্টুডিও থেকে আপনার দৃশ্য ও থিম সেভ করে রাখতে পারবেন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {videoProjects.map((proj) => (
              <div
                key={proj.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#1E3352] bg-[#0C1627] p-4"
              >
                <div className="min-w-0">
                  <h4 className="truncate text-base font-semibold text-white">{proj.title}</h4>
                  <p className="mt-1 text-xs text-[#7FA0C4]">
                    <span>{proj.aspect}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{proj.scenes.length} দৃশ্য</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{formatBanglaDate(proj.updatedAt)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSavedVideo(proj)}
                    className="rounded-lg border border-[#243B5C] bg-[#101E33] px-3 py-1.5 text-xs font-medium text-[#7DD3FC] hover:border-[#38BDF8] hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    খুলুন
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedVideo(proj.id)}
                    aria-label="মুছে ফেলুন"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7192B5] hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
