# CareCostAI + CarePilot

Our project addresses this challenge through an AI-powered **end-to-end treatment journey** platform that not only estimates medical expenses, discovers suitable facilities, and matches government schemes/insurance — it also estimates **round-trip transportation costs across every visit**, recommends the **best + most affordable + nearest hospital** for the patient's financial condition and location, and guides them from initial consult through post-op follow-up.

## What It Does
- **CarePilot AI Agent (`POST /api/carepilot`):** Gemini-powered floating care navigator across all active pages with **7 grounded function-calling tools**:
  - `search_treatments` — looks up cost benchmarks, CGHS rates, PM-JAY & Aarogyasri packages
  - `search_facilities` — searches curated Hyderabad cost benchmarks (`pricesVerified: true`) **plus** the bundled **30,273-hospital Indian government directory across 36 states/UTs** (`pricesVerified: false`)
  - `estimate_out_of_pocket` — calculates total cost range, government scheme coverage, insurance payout, consumables, co-pay, and room-rent proportionate deduction penalties
  - `check_scheme_eligibility` — indicative matching for **PM-JAY**, **Telangana Aarogyasri**, **CGHS**, **ESIC**, and **Jan Aushadhi**
  - `compare_facilities` — side-by-side comparison without fabricating prices for unavailable specialties
  - `plan_treatment_journey` — full treatment journey planner combining personalized **best + affordable + nearest** hospital ranking (weighted by financial condition, budget, quality, proximity & scheme protection), **round-trip transportation cost** (`bus` / `auto` / `cab` / `self` / `ambulance` across all care-path visits + out-of-city attendant buffer), budget fit status, and step-by-step journey timeline
  - `lookup_official_caps_and_generics` — verified official **NPPA** ceiling prices (coronary stents BMS/DES FY 2026–27, primary knee implants), **AB PM-JAY** HBP package references, and **Jan Aushadhi (PMBJP)** generic medicine lookup with official source links (`nppa.gov.in`, `pmbi.co.in`, `pmjay.gov.in`)
- **Drop-in Full Jan Aushadhi Catalog:** Download the full 2,450+ product CSV/JSON from `pmbi.co.in` and place it at `stitch_carecost_ai/data/janAushadhiCatalog.csv` (or `.json`) — the server automatically indexes it at startup (otherwise uses the verified 14-item `pmbi.co.in` sample).
- **Multimodal Bill & Prescription Explainer (`POST /api/carepilot/analyze-doc`):** Upload a hospital bill, estimate, or prescription (`JPG`, `PNG`, `WebP`, or `PDF`, max 4 MB) so Gemini reads visible line items, flags likely non-payable consumables, lists smart billing-desk/TPA questions, and highlights generic **Jan Aushadhi** savings to ask a doctor/pharmacist about.
- **Interactive Affordability Map:** Live **Leaflet + OpenStreetMap** map on Find Care with color-coded markers (`Govt`, `Trust`, `Private`, `Directory`), clickable popups, server-side search over 30,273 hospitals, and OpenStreetMap nearby refresh via browser geolocation.
- **Multilingual Support:** Header language toggle (**EN | తె | हि**) on the Home Dashboard persists user preference so CarePilot replies in English, Telugu, or Hindi.
- **Saved & Family Manager:** Save estimates/facilities and add family members in `localStorage` with live total OOP spend calculation and one-tap CarePilot scheme checks.

## Architecture
- **Frontend:** Vanilla HTML5, CSS (Tailwind CDN), JavaScript (`stitch_carecost_ai/`), matching `DESIGN.md`.
- **Backend:** Node.js + Express (`server.js`), serving static pages and REST APIs:
  - `GET /api/health` — liveness check, Gemini configuration status, and loaded dataset counts
  - `GET /api/meta` — treatments, states, schemes, and stats
  - `GET /api/hospitals/search` — fast in-memory search across 30,273 hospitals (avoids sending a 17.4 MB JSON to the browser)
  - `GET /api/facilities/search`, `GET /api/treatments/search`
  - `POST /api/estimate`, `POST /api/eligibility`, `POST /api/compare`, `POST /api/journey`
  - `POST /api/carepilot`, `POST /api/carepilot/analyze-doc` (rate-limited, API key stays strictly server-side)
- **Data Modules:** `treatments.js`, `facilities.js`, `governmentSchemes.js`, `insurance.js`, and `realHospitals.json`.

## Run Locally
**Prerequisites:** Node.js 20+ and a Google Gemini API key.

1. Copy `.env.example` to `.env` and add your key:
   ```powershell
   copy .env.example .env
   ```
   Set `GEMINI_API_KEY=...` inside `.env` (never commit `.env`!).
2. Install dependencies and start the server:
   ```powershell
   npm install
   npm start
   ```
   *(On Windows, you can also double-click `start.bat`.)*
3. Open `http://localhost:8080`.
4. Verify syntax & modules anytime with:
   ```powershell
   npm run check
   ```

## Deploy to Google Cloud Run
From the repository root (with `gcloud` installed and authenticated):

```powershell
gcloud run deploy carecostai `
  --source . `
  --region asia-south1 `
  --allow-unauthenticated `
  --set-env-vars GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

After deployment:
- Open `https://<your-cloud-run-url>/api/health` and confirm `"geminiConfigured": true` and `"directoryHospitals": 30273`.
- For stronger security before sharing publicly, store `GEMINI_API_KEY` in **Google Cloud Secret Manager** and pass `--set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest`.
- Submit your **Cloud Run URL** (not the legacy static Vercel prototype link, which cannot run `/api/carepilot`).

## Data & Medical Disclaimer
- Curated cost benchmarks represent sample Indian (Hyderabad region) indicative ranges.
- National government directory listings (`realHospitals.json`) do **not** include verified prices, insurance empanelment, or complete emergency-service flags (`emergencyServices` is populated for only 2 of 30,273 source rows). Always confirm directly with the hospital, insurer, or official scheme portal (e.g., `beneficiary.nha.gov.in`).
- For medical emergencies, call **108** immediately. CarePilot does not diagnose diseases or prescribe medicines.
