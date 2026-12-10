import { useEffect, useRef, useState } from "react";
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  onresult: (e: { results: ArrayLike<[{ transcript: string }]> }) => void;
  onerror: () => void;
  onend: () => void;
};
type Constructor = new () => Recognition;
export function useVoice(draft: string, write: (value: string) => void) {
  const mic = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(
    () => () => {
      const active = mic.current;
      mic.current = null;
      active?.abort();
    },
    [],
  );
  function stop() {
    const active = mic.current;
    mic.current = null;
    active?.abort();
    setListening(false);
    setNotice("");
  }
  function toggle() {
    if (mic.current) {
      stop();
      return;
    }
    const browser = window as Window & {
      SpeechRecognition?: Constructor;
      webkitSpeechRecognition?: Constructor;
    };
    const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Speech) {
      setNotice(
        "Voice input is unavailable in this browser. You can still type your question.",
      );
      return;
    }
    const failed = () => {
      stop();
      setNotice(
        "Couldn’t hear you. Check microphone access or type your question.",
      );
    };
    try {
      const active = new Speech();
      mic.current = active;
      active.lang = navigator.language || "en-US";
      active.continuous = false;
      active.interimResults = true;
      active.onresult = (e) => {
        if (mic.current === active)
          write(
            [
              draft.trimEnd(),
              Array.from(e.results, (r) => r[0].transcript).join(" "),
            ]
              .filter(Boolean)
              .join(" "),
          );
      };
      active.onerror = () => {
        if (mic.current === active) failed();
      };
      active.onend = () => {
        if (mic.current === active) {
          mic.current = null;
          setListening(false);
        }
      };
      setNotice("");
      setListening(true);
      active.start();
    } catch {
      failed();
    }
  }
  return { listening, notice, toggle, stop };
}
