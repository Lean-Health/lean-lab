# Seven-minute Lean Lab demo

Synthetic data only. One case, from the request to the invoice. Reset with `/seed` before the session if the local file is not the demo set.

Say at the start: this is a demonstration. Prices, slide pictures and the report footer are labelled as demo. There is no login yet, so it must not be used with real patients. The case is created here because no laboratory system is connected. In a lab, this request would already have a number.

1. **Accessioning** (`/acceptance`) — 60 seconds. New case. Scan `public/demo-forms/breast.pdf` with **Scan Request with AI**. The form fills the name, date of birth, referring doctor, clinical notes and specimen type. Save. Stay on this case number for the rest of the demo.
2. **Grossing** (`/macro`) — 60 seconds. Open that same case. Read the clinical text that came from the request. Add block A1. A print window opens for the cassette label. Mark grossing done.
3. **Lab** (`/micro`) — 45 seconds. The same case is in the active queue. Process its slide, then finish so it becomes ready for diagnosis.
4. **Coordinator** (`/coordinator`) — 45 seconds. The numbers match the lists. Assign this case to Dr. Ada Klein. A case sent back to the lab is not offered as ready.
5. **Pathologist** (`/diagnosis`) — 2 minutes. Choose Dr. Ada Klein. Open the same case. The selected slide is on the left, in this window. **Preview report** shows the sections that the PDF will contain. **Request IHC** creates a pending slide and sends this case back to the lab.
6. **Lab again** (`/micro`) — 30 seconds. The same case is now an additional request. Process the new slide and finish. It returns to the pathologist.
7. **Sign** — 30 seconds. Open the same case. Write a one-line conclusion, preview the report, confirm the signature. The PDF uses those same sections, including "Demonstration report".
8. **Billing** (`/billing`) — 30 seconds. Open that signed case. The lines come from its specimens and stains. The page says **Demo price list. Not a real fee schedule.** above the invoice.

Stop. Do not show login, audit history, or a real tariff.
