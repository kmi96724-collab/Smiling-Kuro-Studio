import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";

interface VoiceCommandBarProps {
  isOpen: boolean;
  onClose: () => void;
  onCommand: (spokenText: string) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const VoiceCommandBar: React.FC<VoiceCommandBarProps> = ({ isOpen, onClose, onCommand }) => {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopRecognition = () => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recRef.current = null;
    setListening(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopRecognition();
      setTranscript("");
      setErrorMsg("");
    }
    return () => stopRecognition();
  }, [isOpen]);

  const toggleListening = () => {
    if (listening) {
      stopRecognition();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SR) {
      setErrorMsg("আপনার ব্রাউজারে বাংলা ভয়েস রিকগনিশন সাপোর্ট করে না। অনুগ্রহ করে Chrome বা Edge ব্যবহার করুন।");
      return;
    }

    setErrorMsg("");
    setTranscript("");
    const rec = new SR();
    rec.lang = "bn-BD";
    rec.continuous = false;
    rec.interimResults = true;

    let finalSpoken = "";
    rec.onresult = (ev) => {
      let combined = "";
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i][0].transcript;
      }
      finalSpoken = combined.trim();
      setTranscript(finalSpoken);
    };

    rec.onerror = (ev) => {
      if (ev.error === "not-allowed") {
        setErrorMsg("মাইক্রোফোনের অনুমতি দেওয়া হয়নি। ব্রাউজার সেটিংস থেকে মাইক্রোফোন অনুমতি চালু করুন।");
      } else {
        setErrorMsg("আওয়াজ স্পষ্টভাবে শোনা যায়নি। আবার চেষ্টা করুন।");
      }
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      if (finalSpoken) {
        onCommand(finalSpoken);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setErrorMsg("মাইক্রোফোন চালু করা যায়নি। আবার চেষ্টা করুন।");
      setListening(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-x-0 bottom-5 z-40 mx-auto max-w-xl px-4 animate-kuro-fade-up">
      <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#0B1526]/95 p-4 shadow-2xl shadow-black/50 backdrop-blur-md">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleListening}
              aria-label={listening ? "শোনা বন্ধ করুন" : "কথা বলুন"}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                listening
                  ? "bg-[#38BDF8] text-[#04111F]"
                  : "border border-[#2A456A] bg-[#12223B] text-[#38BDF8] hover:border-[#38BDF8]"
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                {listening ? "শুনছি... বাংলায় বলুন" : "ভয়েস কমান্ড ও বাংলা ডিক্টেশন"}
              </p>
              <p className="mt-0.5 truncate text-xs text-[#8AA7C7]">
                {transcript || "বলুন: “ভয়েস তৈরি করো”, “প্লে করো”, “ভিডিও”, “চ্যাট”, বা সরাসরি টেক্সট বলুন"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ভয়েস কমান্ড বন্ধ করুন"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#7FA0C4] hover:bg-[#162742] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <p className="mt-2.5 text-xs text-amber-300">{errorMsg}</p>
        )}

        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#1A2D4A] pt-2.5 text-[11px] text-[#6F91B5]">
          <span>“ভয়েস তৈরি করো”</span>
          <span aria-hidden="true">·</span>
          <span>“ডাউনলোড করো”</span>
          <span aria-hidden="true">·</span>
          <span>“ভিডিও খোলো”</span>
          <span aria-hidden="true">·</span>
          <span>“চ্যাট খোলো”</span>
          <span aria-hidden="true">·</span>
          <span>“মুছে ফেলো”</span>
        </div>
      </div>
    </div>
  );
};
