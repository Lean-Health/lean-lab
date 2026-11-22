import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { jsPDF } from "jspdf";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "demo-forms");
mkdirSync(root, { recursive: true });

const forms = [
  {
    id: "breast",
    kind: "typed",
    file: "breast.pdf",
    patient: "Giulia Marchetti",
    dob: "14/03/1979",
    prescriber: "Dr. Elena Rossi",
    specimen: "Breast core biopsy",
    clinical: "Screening mammogram, BI-RADS 4, left upper outer core.",
  },
  {
    id: "colon",
    kind: "handwritten",
    file: "colon.pdf",
    patient: "Thomas Becker",
    dob: "02/11/1968",
    prescriber: "Dr. Markus Weber",
    specimen: "Colon polyp",
    clinical: "Polyp at 25 cm, snared. Query adenoma.",
  },
];

function lines(form) {
  return [
    "SYNTHETIC – DEMO",
    "Lean Lab referral",
    `Kind: ${form.kind}`,
    `Patient name: ${form.patient}`,
    `Date of birth: ${form.dob}`,
    `Prescriber: ${form.prescriber}`,
    `Specimen type: ${form.specimen}`,
    `Clinical notes: ${form.clinical}`,
  ];
}

for (const form of forms) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(42);
  doc.setTextColor(210, 210, 210);
  doc.text("SYNTHETIC – DEMO", 70, 420, { angle: 32 });
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(18);
  doc.text("Lean Lab referral", 48, 64);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  let y = 100;
  for (const line of lines(form)) {
    doc.text(line, 48, y);
    y += 22;
  }
  if (form.kind === "handwritten") {
    doc.setFont("times", "italic");
    doc.setFontSize(16);
    doc.text("Hand note: polyp at 25 cm, snared.", 60, y + 28);
  }
  writeFileSync(join(root, form.file), Buffer.from(doc.output("arraybuffer")));
}

const photo = {
  kind: "photo",
  patient: "Lena Hoffmann",
  dob: "22/06/1985",
  prescriber: "Dr. Sara Conti",
  specimen: "Skin excision",
  clinical: "Pigmented lesion, left shoulder, 8 mm, query melanoma.",
};
const photoLines = [
  "SYNTHETIC – DEMO",
  "Lean Lab referral",
  "Kind: photo",
  `Patient name: ${photo.patient}`,
  `Date of birth: ${photo.dob}`,
  `Prescriber: ${photo.prescriber}`,
  `Specimen type: ${photo.specimen}`,
  `Clinical notes: ${photo.clinical}`,
];
const text = photoLines
  .map((line, index) => `<text x="36" y="${78 + index * 36}" font-family="Georgia, serif" font-size="18" fill="#1c1917">${line}</text>`)
  .join("\n");
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="980" height="1280" viewBox="0 0 980 1280">
  <rect width="980" height="1280" fill="#b7a894"/>
  <g transform="translate(150 90) rotate(-8)">
    <rect x="8" y="10" width="640" height="900" fill="#000" opacity="0.18"/>
    <rect width="640" height="900" fill="#f7f4ef" stroke="#d6d3d1"/>
    <text x="36" y="42" font-family="Georgia, serif" font-size="28" fill="#d6d3d1" transform="rotate(18 180 420)">SYNTHETIC – DEMO</text>
    ${text}
  </g>
</svg>
`;
writeFileSync(join(root, "skin.svg"), svg);

const workflow = new jsPDF({ unit: "pt", format: "a4" });
workflow.setFont("times", "bold");
workflow.setFontSize(16);
workflow.setTextColor(20, 20, 20);
workflow.text("Pathology request", 48, 64);
workflow.setFont("times", "normal");
workflow.setFontSize(12);
const workflowLines = [
  "Patient name: Helene Marchand",
  "Date of birth: 12/05/1974",
  "Prescriber: Dr. Paul Bernard",
  "Specimen type: Breast core biopsy",
  "Clinical notes: Screening mammogram, BI-RADS 4, right breast core.",
];
workflowLines.forEach((line, index) => workflow.text(line, 48, 108 + index * 28));
writeFileSync(join(root, "workflow.pdf"), Buffer.from(workflow.output("arraybuffer")));
console.log("wrote demo forms");
