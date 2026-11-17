import type { BillingStatus, CaseStatus } from "@/core/domain/case-lifecycle";
import type { StainType } from "@/lib/types";

// Synthetic data only. Names, dates of birth and findings are invented.

export const DEMO_CASE_PREFIX = "DEMO-";

export interface DemoSlide {
  stain: StainType;
  suffix: string;
  status: "pending" | "ready";
}

export interface DemoBlock {
  label: string;
  slides: DemoSlide[];
}

export interface DemoSpecimen {
  label: string;
  description: string;
  blocks: DemoBlock[];
}

export interface DemoCase {
  id: string;
  patientName: string;
  dob: string;
  status: CaseStatus;
  billingStatus: BillingStatus;
  specimenType: string;
  department: string;
  urgent: boolean;
  daysAgo: number;
  // Index into the lab's active pathologists, wrapped if the lab has fewer.
  pathologist: number | null;
  clinicalInfo: string;
  macro?: string;
  immuno?: string;
  diagnosis?: string;
  specimens: DemoSpecimen[];
}

const he = (label: string, status: DemoSlide["status"], extra: DemoSlide[] = []): DemoBlock => ({
  label,
  slides: [{ stain: "HE", suffix: "HE", status }, ...extra],
});

const stain = (stain: StainType, suffix: string, status: DemoSlide["status"]): DemoSlide => ({
  stain,
  suffix,
  status,
});

export const DEMO_CASES: DemoCase[] = [
  {
    id: "DEMO-2026-0001",
    patientName: "Lena Hoffmann",
    dob: "1968-03-14",
    status: "registered",
    billingStatus: "not_ready",
    specimenType: "Skin biopsy",
    department: "Dermatology",
    urgent: false,
    daysAgo: 0,
    pathologist: null,
    clinicalInfo: "Pigmented lesion left forearm, 6 mm, irregular border. Exclude melanoma.",
    specimens: [{ label: "A", description: "Skin punch biopsy, left forearm", blocks: [] }],
  },
  {
    id: "DEMO-2026-0002",
    patientName: "Giulia Marchetti",
    dob: "1975-11-02",
    status: "registered",
    billingStatus: "not_ready",
    specimenType: "Breast core biopsy",
    department: "Gynecology",
    urgent: true,
    daysAgo: 0,
    pathologist: null,
    clinicalInfo: "BI-RADS 5 mass right breast, upper outer quadrant, 18 mm.",
    specimens: [{ label: "A", description: "Core needle biopsy, right breast", blocks: [] }],
  },
  {
    id: "DEMO-2026-0003",
    patientName: "Thomas Becker",
    dob: "1959-07-21",
    status: "registered",
    billingStatus: "not_ready",
    specimenType: "Colon polyp",
    department: "Gastroenterology",
    urgent: false,
    daysAgo: 1,
    pathologist: null,
    clinicalInfo: "Screening colonoscopy, two sessile polyps in the sigmoid colon.",
    specimens: [
      { label: "A", description: "Polyp, sigmoid colon at 25 cm", blocks: [] },
      { label: "B", description: "Polyp, sigmoid colon at 30 cm", blocks: [] },
    ],
  },
  {
    id: "DEMO-2026-0004",
    patientName: "Claire Dubois",
    dob: "1982-05-09",
    status: "macro_done",
    billingStatus: "not_ready",
    specimenType: "Gastric biopsy",
    department: "Gastroenterology",
    urgent: false,
    daysAgo: 1,
    pathologist: null,
    clinicalInfo: "Epigastric pain, suspected Helicobacter gastritis.",
    macro: "Four tan mucosal fragments, 2 to 4 mm, entirely submitted in two cassettes.",
    specimens: [
      {
        label: "A",
        description: "Gastric antrum biopsies",
        blocks: [he("A1", "pending"), he("A2", "pending")],
      },
    ],
  },
  {
    id: "DEMO-2026-0005",
    patientName: "Markus Weber",
    dob: "1954-09-30",
    status: "macro_done",
    billingStatus: "not_ready",
    specimenType: "Prostate biopsy",
    department: "Urology",
    urgent: false,
    daysAgo: 2,
    pathologist: null,
    clinicalInfo: "PSA 8.4 ng/mL, PI-RADS 4 lesion left peripheral zone.",
    macro: "Two labelled containers with core biopsies, 12 to 15 mm each, submitted entirely.",
    specimens: [
      { label: "A", description: "Prostate, left, core biopsies", blocks: [he("A1", "pending"), he("A2", "pending")] },
      { label: "B", description: "Prostate, right, core biopsies", blocks: [he("B1", "pending")] },
    ],
  },
  {
    id: "DEMO-2026-0006",
    patientName: "Sofia Ricci",
    dob: "1990-01-17",
    status: "macro_done",
    billingStatus: "not_ready",
    specimenType: "Lymph node",
    department: "Surgery",
    urgent: true,
    daysAgo: 2,
    pathologist: null,
    clinicalInfo: "Enlarged cervical lymph node, 3 weeks of night sweats. Exclude lymphoma.",
    macro: "Lymph node 22 x 15 x 10 mm, bisected, cut surface homogeneous, fish-flesh appearance.",
    specimens: [{ label: "A", description: "Lymph node, left cervical", blocks: [he("A1", "pending")] }],
  },
  {
    id: "DEMO-2026-0007",
    patientName: "Anna Schmidt",
    dob: "1971-12-05",
    status: "processing",
    billingStatus: "not_ready",
    specimenType: "Breast core biopsy",
    department: "Gynecology",
    urgent: false,
    daysAgo: 4,
    pathologist: 0,
    clinicalInfo: "Palpable mass left breast, 25 mm.",
    macro: "Three cores, 10 to 14 mm, submitted entirely.",
    specimens: [
      {
        label: "A",
        description: "Core needle biopsy, left breast",
        blocks: [
          he("A1", "ready", [
            stain("IHC", "IHC-HER2", "pending"),
            stain("IHC", "IHC-Ki67", "pending"),
          ]),
        ],
      },
    ],
  },
  {
    id: "DEMO-2026-0008",
    patientName: "Pierre Laurent",
    dob: "1963-04-27",
    status: "processing",
    billingStatus: "not_ready",
    specimenType: "Liver biopsy",
    department: "Hepatology",
    urgent: false,
    daysAgo: 5,
    pathologist: 1,
    clinicalInfo: "Raised transaminases, suspected steatohepatitis.",
    macro: "One core 18 mm, submitted entirely.",
    specimens: [
      {
        label: "A",
        description: "Liver core biopsy",
        blocks: [he("A1", "ready", [stain("PAS", "PAS", "pending")])],
      },
    ],
  },
  {
    id: "DEMO-2026-0009",
    patientName: "Jonas Fischer",
    dob: "1948-08-12",
    status: "diagnosis_pending",
    billingStatus: "not_ready",
    specimenType: "Colon polyp",
    department: "Gastroenterology",
    urgent: true,
    daysAgo: 3,
    pathologist: null,
    clinicalInfo: "Polyp 15 mm, ascending colon, removed by snare.",
    macro: "Polypoid lesion 15 x 12 mm with stalk, bisected along the stalk.",
    specimens: [
      { label: "A", description: "Polyp, ascending colon", blocks: [he("A1", "ready"), he("A2", "ready")] },
    ],
  },
  {
    id: "DEMO-2026-0010",
    patientName: "Martina Conte",
    dob: "1986-06-23",
    status: "diagnosis_pending",
    billingStatus: "not_ready",
    specimenType: "Skin excision",
    department: "Dermatology",
    urgent: false,
    daysAgo: 3,
    pathologist: null,
    clinicalInfo: "Re-excision of basal cell carcinoma, nose.",
    macro: "Skin ellipse 14 x 6 mm, margins inked, serially sectioned.",
    specimens: [{ label: "A", description: "Skin excision, nose", blocks: [he("A1", "ready")] }],
  },
  {
    id: "DEMO-2026-0011",
    patientName: "Hannah Wagner",
    dob: "1979-02-11",
    status: "diagnosis_pending",
    billingStatus: "not_ready",
    specimenType: "Endometrial biopsy",
    department: "Gynecology",
    urgent: false,
    daysAgo: 2,
    pathologist: null,
    clinicalInfo: "Postmenopausal bleeding, endometrium 9 mm on ultrasound.",
    macro: "Tan fragments in aggregate 15 x 10 x 3 mm, submitted entirely.",
    specimens: [{ label: "A", description: "Endometrial sampling", blocks: [he("A1", "ready")] }],
  },
  {
    id: "DEMO-2026-0012",
    patientName: "Luca Romano",
    dob: "1966-10-08",
    status: "diagnosis_pending",
    billingStatus: "not_ready",
    specimenType: "Gastric biopsy",
    department: "Gastroenterology",
    urgent: false,
    daysAgo: 4,
    pathologist: 0,
    clinicalInfo: "Barrett surveillance, distal oesophagus.",
    macro: "Six mucosal fragments, 2 to 3 mm, submitted entirely.",
    specimens: [{ label: "A", description: "Distal oesophagus biopsies", blocks: [he("A1", "ready")] }],
  },
  {
    id: "DEMO-2026-0013",
    patientName: "Elisabeth Braun",
    dob: "1957-03-29",
    status: "diagnosis_pending",
    billingStatus: "not_ready",
    specimenType: "Lung core biopsy",
    department: "Pulmonology",
    urgent: false,
    daysAgo: 6,
    pathologist: 0,
    clinicalInfo: "Spiculated nodule right upper lobe, 24 mm, former smoker.",
    macro: "Two cores, 8 and 11 mm, submitted entirely.",
    immuno: "TTF-1 positive in tumour cells. p40 negative.",
    specimens: [
      {
        label: "A",
        description: "CT-guided core biopsy, right upper lobe",
        blocks: [he("A1", "ready", [stain("IHC", "IHC-TTF1", "ready"), stain("IHC", "IHC-p40", "ready")])],
      },
    ],
  },
  {
    id: "DEMO-2026-0014",
    patientName: "Camille Moreau",
    dob: "1973-07-15",
    status: "diagnosis_pending",
    billingStatus: "not_ready",
    specimenType: "Thyroid lobectomy",
    department: "Surgery",
    urgent: false,
    daysAgo: 9,
    pathologist: 2,
    clinicalInfo: "Nodule left lobe, Bethesda IV on cytology.",
    macro: "Left thyroid lobe 45 g, well-circumscribed nodule 21 mm, capsule submitted entirely.",
    specimens: [
      {
        label: "A",
        description: "Thyroid, left lobe",
        blocks: [he("A1", "ready"), he("A2", "ready"), he("A3", "ready")],
      },
    ],
  },
  {
    id: "DEMO-2026-0015",
    patientName: "Felix Neumann",
    dob: "1981-12-19",
    status: "reported",
    billingStatus: "ready",
    specimenType: "Skin biopsy",
    department: "Dermatology",
    urgent: false,
    daysAgo: 8,
    pathologist: 1,
    clinicalInfo: "Erythematous scaly plaque, back.",
    macro: "Punch biopsy 4 mm, bisected.",
    diagnosis: "Superficial basal cell carcinoma. Lateral margins free, closest 1.2 mm.",
    specimens: [{ label: "A", description: "Skin punch biopsy, back", blocks: [he("A1", "ready")] }],
  },
  {
    id: "DEMO-2026-0016",
    patientName: "Chiara Esposito",
    dob: "1969-09-04",
    status: "reported",
    billingStatus: "ready",
    specimenType: "Breast core biopsy",
    department: "Gynecology",
    urgent: false,
    daysAgo: 12,
    pathologist: 0,
    clinicalInfo: "Mass right breast, 14 mm, BI-RADS 4c.",
    macro: "Four cores, 9 to 15 mm, submitted entirely.",
    immuno: "ER 90% strong, PR 40% moderate, HER2 score 1+, Ki-67 15%.",
    diagnosis: "Invasive carcinoma of no special type, grade 2. Hormone receptor positive, HER2 negative.",
    specimens: [
      {
        label: "A",
        description: "Core needle biopsy, right breast",
        blocks: [
          he("A1", "ready", [
            stain("IHC", "IHC-ER", "ready"),
            stain("IHC", "IHC-PR", "ready"),
            stain("IHC", "IHC-HER2", "ready"),
            stain("IHC", "IHC-Ki67", "ready"),
          ]),
        ],
      },
    ],
  },
  {
    id: "DEMO-2026-0017",
    patientName: "Stefan Koch",
    dob: "1961-01-26",
    status: "reported",
    billingStatus: "billed",
    specimenType: "Colon polyp",
    department: "Gastroenterology",
    urgent: false,
    daysAgo: 20,
    pathologist: 2,
    clinicalInfo: "Screening colonoscopy, polyp 8 mm, rectum.",
    macro: "Polyp 8 x 6 mm, submitted entirely.",
    diagnosis: "Tubular adenoma with low-grade dysplasia. Completely excised.",
    specimens: [{ label: "A", description: "Polyp, rectum", blocks: [he("A1", "ready")] }],
  },
  {
    id: "DEMO-2026-0018",
    patientName: "Paolo Gallo",
    dob: "1952-05-31",
    status: "reported",
    billingStatus: "billed",
    specimenType: "Prostate biopsy",
    department: "Urology",
    urgent: false,
    daysAgo: 25,
    pathologist: 1,
    clinicalInfo: "PSA 6.1 ng/mL, follow-up biopsy.",
    macro: "Twelve cores in six containers, submitted entirely.",
    diagnosis: "Benign prostatic tissue with focal chronic inflammation. No carcinoma identified.",
    specimens: [
      { label: "A", description: "Prostate, left, core biopsies", blocks: [he("A1", "ready")] },
      { label: "B", description: "Prostate, right, core biopsies", blocks: [he("B1", "ready")] },
    ],
  },
];
