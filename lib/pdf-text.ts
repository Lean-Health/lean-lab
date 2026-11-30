import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(path.join(process.cwd(), "package.json"));

async function installPdfWorker(): Promise<void> {
  const host = globalThis as { pdfjsWorker?: { WorkerMessageHandler?: unknown } };
  if (host.pdfjsWorker?.WorkerMessageHandler) return;
  const { getData, getPath } = require("pdf-parse/worker") as {
    getData: () => string;
    getPath: () => string;
  };
  const load = new Function("specifier", "return import(specifier)") as (
    specifier: string
  ) => Promise<{ WorkerMessageHandler?: unknown }>;
  const bundled = getData();
  const fileUrl = pathToFileURL(getPath()).href;
  let lastError: unknown;
  for (const specifier of [bundled, fileUrl]) {
    try {
      const worker = await load(specifier);
      if (!worker.WorkerMessageHandler) continue;
      host.pdfjsWorker = { WorkerMessageHandler: worker.WorkerMessageHandler };
      return;
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) throw lastError;
}

function pdfLiteralText(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const lines: string[] = [];
  const pattern = /\((?:\\[()\\]|[^\\)])*\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw))) {
    const inner = match[0].slice(1, match[0].lastIndexOf(")"));
    lines.push(inner.replace(/\\([()\\])/g, "$1").replace(/\\n/g, "\n"));
  }
  return lines.join("\n");
}

function installPdfDom(): void {
  if (typeof globalThis.DOMMatrix !== "undefined") return;
  class Matrix {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;
    is2D = true;
    constructor(init?: string | number[]) {
      const nums = Array.isArray(init)
        ? init
        : typeof init === "string"
          ? (init.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number)
          : [];
      if (nums.length >= 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = nums;
      }
    }
    multiplySelf() { return this; }
    preMultiplySelf() { return this; }
    translateSelf() { return this; }
    scaleSelf() { return this; }
    invertSelf() { return this; }
  }
  Object.assign(globalThis, { DOMMatrix: Matrix });
}

export async function pdfPlainText(buffer: Buffer): Promise<string> {
  const literals = pdfLiteralText(buffer);
  try {
    installPdfDom();
    await installPdfWorker();
    const loaded = await import("pdf-parse");
    const Parser = "PDFParse" in loaded ? loaded.PDFParse : null;
    if (!Parser) return literals;
    const parser = new Parser({ data: buffer });
    const result = await parser.getText();
    if (typeof parser.destroy === "function") await parser.destroy();
    const parsed = typeof result?.text === "string" ? result.text.trim() : "";
    return parsed.length >= literals.trim().length ? parsed : literals;
  } catch {
    return literals;
  }
}
