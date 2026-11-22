// The browser speech engine turns the microphone into text. Audio is not stored here.
// With real records the microphone stays off, the same boundary as a cloud model.
export const DICTATION_LANG = process.env.NEXT_PUBLIC_DICTATION_LANG || "en-US";

export function speechRecognitionAllowed(realData: boolean): boolean {
  return !realData;
}

export function joinDictation(base: string, spoken: string): string {
  const addition = spoken.replace(/\s+/g, " ").trim();
  if (!addition) return base;
  if (!base) return addition;
  return `${base}${/\s$/.test(base) ? "" : " "}${addition}`;
}

type SpeechAlternative = { transcript?: string };
type SpeechResult = { isFinal: boolean; 0?: SpeechAlternative };
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };

export type SpeechEngine = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function browserSpeechEngine(): (new () => SpeechEngine) | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: new () => SpeechEngine;
    webkitSpeechRecognition?: new () => SpeechEngine;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function listenForDictation(
  input: {
    lang: string;
    base: string;
    onText: (value: string) => void;
    onEnd: () => void;
    onError: (code: string) => void;
  },
  engine: (new () => SpeechEngine) | null = browserSpeechEngine(),
): { stop: () => void } | null {
  if (!engine) return null;
  const recognition = new engine();
  recognition.lang = input.lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  let committed = "";
  let stopped = false;
  recognition.onresult = (event) => {
    let interim = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const piece = event.results[index]?.[0]?.transcript ?? "";
      if (event.results[index]?.isFinal) committed = joinDictation(committed, piece);
      else interim = joinDictation(interim, piece);
    }
    input.onText(joinDictation(input.base, joinDictation(committed, interim)));
  };
  recognition.onerror = (event) => {
    if (event.error === "no-speech" || event.error === "aborted") return;
    stopped = true;
    input.onError(event.error);
  };
  recognition.onend = () => {
    if (stopped) {
      input.onEnd();
      return;
    }
    try {
      recognition.start();
    } catch {
      input.onEnd();
    }
  };
  try {
    recognition.start();
  } catch {
    return null;
  }
  return {
    stop: () => {
      stopped = true;
      recognition.stop();
    },
  };
}
