import type { Case } from "./types";

export const mockCases: Case[] = [
  {
    id: "2026-0001",
    patient_name: "Rossi Mario",
    status: "diagnosis_pending",
    origin: "Ospedale San Giovanni",
    created_at: "2026-02-01T09:00:00Z",
    specimens: [
      {
        id: "s1-001",
        case_id: "2026-0001",
        label: "A",
        qr_code_string: "2026-0001-A",
        blocks: [
          {
            id: "b1-001",
            specimen_id: "s1-001",
            label: "A1",
            macro_description:
              "Fragment of gastric mucosa, tan-pink, 2.1 cm. Multiple small polyps, largest 0.3 cm.",
            status: "scanned",
            slides: [
              {
                id: "sl1-001",
                block_id: "b1-001",
                stain_type: "HE",
                qr_code_string: "2026-0001-A1-HE-1",
                digital_image_url: "/placeholder-slide.svg",
                status: "reviewed",
              },
              {
                id: "sl1-002",
                block_id: "b1-001",
                stain_type: "IHC",
                qr_code_string: "2026-0001-A1-IHC-1",
                digital_image_url: "/placeholder-slide.svg",
                status: "scanned",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "2026-0002",
    patient_name: "Bianchi Anna",
    status: "processing",
    origin: "Policlinico Umberto I",
    created_at: "2026-02-02T11:30:00Z",
    specimens: [
      {
        id: "s2-001",
        case_id: "2026-0002",
        label: "A",
        qr_code_string: "2026-0002-A",
        blocks: [
          {
            id: "b2-001",
            specimen_id: "s2-001",
            label: "A1",
            macro_description:
              "Skin punch biopsy, 0.4 cm. Elliptical fragment with central pigmented lesion.",
            status: "ready_for_scan",
            slides: [],
          },
          {
            id: "b2-002",
            specimen_id: "s2-001",
            label: "A2",
            macro_description:
              "Margin re-excision, 1.2 cm linear. Tan tissue, unremarkable.",
            status: "pending",
            slides: [],
          },
        ],
      },
    ],
  },
  {
    id: "2026-0003",
    patient_name: "Verdi Giuseppe",
    status: "registered",
    origin: "Ospedale Fatebenefratelli",
    created_at: "2026-02-03T08:15:00Z",
    specimens: [
      {
        id: "s3-001",
        case_id: "2026-0003",
        label: "A",
        qr_code_string: "2026-0003-A",
        blocks: [],
      },
      {
        id: "s3-002",
        case_id: "2026-0003",
        label: "B",
        qr_code_string: "2026-0003-B",
        blocks: [],
      },
    ],
  },
];

export function getCaseById(id: string): Case | undefined {
  return mockCases.find((c) => c.id === id);
}
