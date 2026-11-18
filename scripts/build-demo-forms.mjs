import { readFileSync, writeFileSync } from "fs";

function textPdf(lines) {
  const content =
    "BT\n/F1 16 Tf\n48 760 Td\n" +
    lines
      .map((line, index) => `${index ? "0 -24 Td\n" : ""}(${line.replace(/[()\\]/g, "")}) Tj\n`)
      .join("") +
    "ET\n";
  const bodies = [
    null,
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const chunks = ["%PDF-1.4\n"];
  const offsets = [0];
  for (let n = 1; n <= 5; n += 1) {
    offsets[n] = Buffer.byteLength(chunks.join(""));
    chunks.push(`${n} 0 obj\n${bodies[n]}\nendobj\n`);
  }
  const xrefAt = Buffer.byteLength(chunks.join(""));
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let n = 1; n <= 5; n += 1) xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  chunks.push(xref);
  chunks.push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);
  return Buffer.from(chunks.join(""), "latin1");
}

function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 8) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1];
    const length = buf.readUInt16BE(i + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  throw new Error("JPEG size not found");
}

function imagePdf(jpeg) {
  const { width, height } = jpegSize(jpeg);
  const pageW = 612;
  const pageH = 792;
  const scale = Math.min((pageW - 48) / width, (pageH - 48) / height);
  const drawW = (width * scale).toFixed(2);
  const drawH = (height * scale).toFixed(2);
  const x = ((pageW - width * scale) / 2).toFixed(2);
  const y = ((pageH - height * scale) / 2).toFixed(2);
  const content = `q ${drawW} 0 0 ${drawH} ${x} ${y} cm /Im0 Do Q\n`;
  const contentBuf = Buffer.from(content, "latin1");
  const objects = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>\n", "latin1"),
    Buffer.from("<< /Type /Pages /Count 1 /Kids [3 0 R] >>\n", "latin1"),
    Buffer.from(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>\n",
      "latin1"
    ),
    Buffer.concat([
      Buffer.from(`<< /Length ${contentBuf.length} >>\nstream\n`, "latin1"),
      contentBuf,
      Buffer.from("endstream\n", "latin1"),
    ]),
    Buffer.concat([
      Buffer.from(
        `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
        "latin1"
      ),
      jpeg,
      Buffer.from("\nendstream\n", "latin1"),
    ]),
  ];
  const chunks = [Buffer.from("%PDF-1.4\n", "latin1")];
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets[index + 1] = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    chunks.push(Buffer.from(`${index + 1} 0 obj\n`, "latin1"), body, Buffer.from("endobj\n", "latin1"));
  });
  const xrefAt = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let n = 1; n <= 5; n += 1) xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(chunks);
}

const dir = "public/demo-forms";
writeFileSync(
  `${dir}/breast.pdf`,
  textPdf([
    "Lean Lab - Pathology request",
    "SYNTHETIC - DEMONSTRATION ONLY - NOT A REAL PATIENT",
    "Patient: Giulia Marchetti",
    "Date of birth: 02/11/1975",
    "Prescriber: Dr. Elena Conti, Gynecology",
    "Specimen: Breast core biopsy",
    "Clinical notes: BI-RADS 5 mass right breast,",
    "upper outer quadrant, 18 mm.",
  ])
);
writeFileSync(`${dir}/colon.pdf`, imagePdf(readFileSync(`${dir}/colon.jpg`)));
writeFileSync(`${dir}/skin.pdf`, imagePdf(readFileSync(`${dir}/skin.jpg`)));
console.log("forms written");
