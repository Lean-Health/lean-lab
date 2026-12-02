"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DICTATION_LANG, listenForDictation, speechRecognitionAllowed } from "@/lib/dictation";

async function speechLanguage(): Promise<string> {
  try {
    const response = await fetch("/api/lab");
    const body = await response.json();
    if (body?.speechLang === "fr") return "fr-FR";
  } catch {
    // The laboratory did not answer. Keep the usual language.
  }
  return DICTATION_LANG === "fr-FR" ? "fr-FR" : "en-US";
}

export function useFieldDictation(onSent: (text: string) => void) {
  const [listeningField, setListeningField] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef<{ stop: () => void } | null>(null);
  const textRef = useRef("");
  const sentRef = useRef(onSent);

  useEffect(() => {
    sentRef.current = onSent;
  }, [onSent]);

  useEffect(() => () => sessionRef.current?.stop(), []);

  function finish(send: boolean) {
    const text = textRef.current;
    sessionRef.current?.stop();
    sessionRef.current = null;
    setListeningField(null);
    if (send && text.trim()) sentRef.current(text);
  }

  async function toggle(field: string, base: string, apply: (value: string) => void) {
    if (listeningField === field) {
      finish(true);
      return;
    }
    if (listeningField) finish(true);
    const response = await fetch("/api/session");
    const body = await response.json().catch(() => null);
    if (!speechRecognitionAllowed(body?.session?.speech === false)) {
      setNotice("The microphone stays off for real records. Type the text instead.");
      return;
    }
    textRef.current = base;
    const session = listenForDictation({
      lang: await speechLanguage(),
      base,
      onText: (value) => {
        textRef.current = value;
        apply(value);
      },
      onEnd: () => {
        sessionRef.current = null;
        setListeningField((current) => (current === field ? null : current));
      },
      onError: (code) => {
        sessionRef.current = null;
        setListeningField(null);
        setNotice(code === "not-allowed" ? "Allow the microphone, then press Dictate again." : "The microphone stopped.");
      },
    });
    if (!session) {
      setNotice("This browser cannot hear the microphone.");
      return;
    }
    sessionRef.current = session;
    setListeningField(field);
    setNotice(null);
  }

  const clearNotice = useCallback(() => setNotice(null), []);

  return { listeningField, notice, toggle, clearNotice };
}
