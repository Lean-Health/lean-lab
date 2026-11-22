import { describe, expect, it } from "vitest";
import { joinDictation, listenForDictation, speechRecognitionAllowed, type SpeechEngine } from "@/lib/dictation";

class FakeEngine implements SpeechEngine {
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: SpeechEngine["onresult"] = null;
  onerror: SpeechEngine["onerror"] = null;
  onend: SpeechEngine["onend"] = null;
  start() {}
  stop() {
    this.onend?.();
  }
  hear(transcript: string, isFinal: boolean) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript } }] });
  }
}

describe("dictation", () => {
  it("keeps the microphone off for real records", () => {
    expect(speechRecognitionAllowed(false)).toBe(true);
    expect(speechRecognitionAllowed(true)).toBe(false);
  });

  it("appends what was heard to the text already written", () => {
    expect(joinDictation("", "Benign breast tissue.")).toBe("Benign breast tissue.");
    expect(joinDictation("Two cores.", "twelve millimeters")).toBe("Two cores. twelve millimeters");
    expect(joinDictation("Two cores ", "  twelve   millimeters ")).toBe("Two cores twelve millimeters");
  });

  it("writes the spoken words into the field and keeps them when the microphone stops", () => {
    const engine = new FakeEngine();
    const heard: string[] = [];
    const session = listenForDictation(
      {
        lang: "en-US",
        base: "Two cores.",
        onText: (value) => heard.push(value),
        onEnd: () => undefined,
        onError: () => undefined,
      },
      class extends FakeEngine {
        constructor() {
          super();
          return engine;
        }
      },
    );
    engine.hear("benign", false);
    engine.hear("benign breast tissue", true);
    session?.stop();
    expect(heard).toEqual(["Two cores. benign", "Two cores. benign breast tissue"]);
  });
});
