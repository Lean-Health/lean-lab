export const DEFAULT_JARGON_EN = [
  "specimen",
  "biopsy",
  "core",
  "fragment",
  "nodule",
  "cyst",
  "polyp",
  "lesion",
  "margin",
  "ink",
  "fixation",
  "formalin",
  "cassette",
  "block",
  "entirely submitted",
  "in toto",
  "greatest dimension",
  "mucosa",
  "serosa",
  "parenchyma",
  "necrosis",
  "hemorrhage",
  "calcification",
  "lymph node",
  "excision",
].join("\n");

export const DEFAULT_JARGON_FR = [
  "pièce",
  "biopsie",
  "carotte",
  "fragment",
  "nodule",
  "kyste",
  "polype",
  "lésion",
  "marge",
  "encre",
  "fixation",
  "formol",
  "cassette",
  "inclusion",
  "en totalité",
  "entièrement inclus",
  "plus grand axe",
  "muqueuse",
  "séreuse",
  "parenchyme",
  "nécrose",
  "hémorragie",
  "calcification",
  "ganglion",
  "exérèse",
].join("\n");

export function defaultJargon(language: string): string {
  return language === "fr" ? DEFAULT_JARGON_FR : DEFAULT_JARGON_EN;
}

export function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function jargonWords(raw: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const line of raw.split(/\n/)) {
    const word = line.trim();
    if (word.length < 2 || word.length > 40) continue;
    const key = fold(word);
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
    if (words.length >= 80) break;
  }
  return words;
}

function distance(left: string, right: string): number {
  if (Math.abs(left.length - right.length) > 2) return 9;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + cost);
      previous = current;
    }
  }
  return row[right.length];
}

export type JargonHint = { heard: string; term: string };

export function jargonHints(text: string, words: string[]): JargonHint[] {
  const terms = words.map((word) => ({ word, key: fold(word) }));
  const exact = new Set(terms.map((term) => term.key));
  const hints: JargonHint[] = [];
  const used = new Set<string>();
  for (const token of text.match(/[\p{L}\p{N}]+/gu) ?? []) {
    const key = fold(token);
    if (key.length < 4 || exact.has(key) || used.has(key)) continue;
    let best: { word: string; score: number } | null = null;
    for (const term of terms) {
      if (term.key.includes(" ")) continue;
      const score = distance(key, term.key);
      const limit = Math.min(key.length, term.key.length) <= 5 ? 1 : 2;
      if (score === 0 || score > limit) continue;
      if (!best || score < best.score) best = { word: term.word, score };
    }
    if (!best) continue;
    used.add(key);
    hints.push({ heard: token, term: best.word });
    if (hints.length >= 6) break;
  }
  return hints;
}

export function replaceHeard(text: string, heard: string, term: string): string {
  const target = fold(heard);
  return text.replace(/[^\s]+/g, (token) => {
    const match = token.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}]+)([^\p{L}\p{N}]*)$/u);
    if (!match || fold(match[2]) !== target) return token;
    return `${match[1]}${term}${match[3]}`;
  });
}
