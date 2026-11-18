export const DEMO_REQUEST_FORMS = [
  {
    id: "breast",
    title: "Breast core biopsy, typed",
    href: "/demo-forms/breast.pdf",
    patient: "Giulia Marchetti",
  },
  {
    id: "colon",
    title: "Colon polyp, handwritten",
    href: "/demo-forms/colon.pdf",
    patient: "Thomas Becker",
  },
  {
    id: "skin",
    title: "Skin biopsy, photographed",
    href: "/demo-forms/skin.pdf",
    patient: "Lena Hoffmann",
  },
] as const;

export function demoRequestUrl(specimenType: string | null | undefined): string {
  const specimen = (specimenType ?? "").toLowerCase();
  if (specimen.includes("colon")) return "/demo-forms/colon.pdf";
  if (specimen.includes("skin")) return "/demo-forms/skin.pdf";
  if (specimen.includes("breast")) return "/demo-forms/breast.pdf";
  return "/demo-forms/breast.pdf";
}
