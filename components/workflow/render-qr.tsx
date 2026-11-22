"use client";

import { createElement } from "react";
import { createRoot } from "react-dom/client";
import QRCode from "react-qr-code";

/** Render a QR as inline SVG locally (no network). */
export async function renderQrSvg(value: string, size = 60): Promise<string> {
  const container = document.createElement("div");
  container.style.cssText = "position:fixed;left:-9999px;top:0;width:0;height:0;overflow:hidden;";
  document.body.appendChild(container);
  const root = createRoot(container);
  root.render(createElement(QRCode, { value, size, level: "M" }));
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
  const svg = container.querySelector("svg");
  const html = svg ? svg.outerHTML : "";
  root.unmount();
  container.remove();
  return html;
}
