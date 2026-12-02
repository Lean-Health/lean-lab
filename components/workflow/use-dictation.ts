"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DICTATION_LANG, listenForDictation, speechRecognitionAllowed } from "@/lib/dictation";

function usualLanguage(): string {
  return DICTATION_LANG === "fr-FR" ? "fr-FR" : "en-US";
}

export function useFieldDictation(onSent: (text: string) => void) {
  const [listeningField, setListeningField] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef<{ stop: () => void } | null>(null);
  const textRef = useRef("");
  const sentRef = useRef(onSent);
  const langRef = useRef(usualLanguage());
  const speechRef = useRef(true);

  useEffect(() => {
    sentRef.current = onSent;
  }, [onSent]);

  useEffect(() => {
    let ignore = false;
    fetch("/api/lab")
      .then((response) => response.json())
      .then((body) => {
        if (ignore) return;
        if (body?.speechLang === "fr") langRef.current = "fr-FR";
        else if (body?.speechLang === "en") langRef.current = "en-US";
      })
      .catch(() => undefined);
    fetch("/api/session")
      .then((response) => response.json())
      .then((body) => {
        if (!ignore) speechRef.current = speechRecognitionAllowed(body?.session?.speech === false);
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => () => sessionRef.current?.stop(), []);

  function finish(send: boolean) {
    const text = textRef.current;
    sessionRef.current?.stop();
    sessionRef.current = null;
    setListeningField(null);
    if (send && text.trim()) sentRef.current(text);
  }

  function toggle(field: string, base: string, apply: (value: string) => void) {
    if (listeningField === field) {
      finish(true);
      return;
    }
    if (listeningField) finish(true);
    if (!speechRef.current) {
      setNotice("The microphone stays off for real records. Type the text instead.");
      return;
    }
    textRef.current = base;
    const session = listenForDictation({
      lang: langRef.current,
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
