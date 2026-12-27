# CareCostAI + CarePilot

Our project addresses India's healthcare affordability gap through an AI-powered **end-to-end treatment journey** platform that estimates medical expenses, discovers suitable hospitals, checks government schemes & insurance, estimates **round-trip transportation costs across every visit**, recommends the **best + most affordable + nearest hospital** for the patient's financial condition and location, and reads uploaded hospital bills or prescriptions — built with the **Google Gemini API** (`@google/genai`) and packaged for **Google Cloud Run**.

## Current Verified Dataset Stats (`GET /api/health`)
- **18** Indian procedures & diagnostics (`treatments.js`)
- **19** curated benchmarked hospitals across **6 Indian metros** (`facilities.js`)
- **30,273** Indian government directory hospitals across **36 states/UTs** (`realHospitals.json`, 171 invalid overseas coords filtered; prices marked **not available**)
- **13** national & state government healthcare schemes (`governmentSchemes.js`)
- **5** insurance provider rule sets (`insurance.js`)
- **2** official **NPPA** DPCO 2013 ceiling-price groups (`officialTariffs.js` — coronary stents & knee implants)
- **31** verified **PMBJP Jan Aushadhi** sample generic medicines (`pmbi.co.in`)
- **0+** human-reviewed hospital quotes via drop-in `verifiedQuotes.csv` → `verifiedQuotes.json` (`server/import-quotes.js --approve`)

## What It Does
- **CarePilot AI Agent (`POST /api/carepilot`):** Gemini-powered floating care navigator across all 6 active pages with **7 grounded function-calling tools**:
  1. `search_treatments` — looks up cost benchmarks, CGHS rates, PM-JAY & Aarogyasri packages
  2. `search_facilities` — searches curated metro benchmarks (`sample_benchmark` / `hospital_quoted`) **plus** the **30,273-hospital** national directory (`not_available` — never AI-guessed)
  3. `estimate_out_of_pocket` — calculates total cost range, govt scheme coverage, insurance payout, consumables, co-pay & room-rent proportionate deduction penalties
  4. `check_scheme_eligibility` — indicative matching across **13** schemes (with explicit SECC 2011 / `beneficiary.nha.gov.in` disclaimer for PM-JAY)
  5. `compare_facilities` — side-by-side comparison without fabricating prices for unavailable specialties
  6. `plan_treatment_journey` — full treatment journey planner combining transparent **FIT /100** scoring (`Cost`, `Quality*`, `Distance`, `Scheme`), **city-tier & custom round-trip transport fares**, **OSRM live road-distance/time routing** (with Haversine fallback), and step-by-step timeline
  7. `lookup_official_caps_and_generics` — quotes exact **NPPA** ceiling prices (excl. GST) & **PMBJP Jan Aushadhi** sample generic ranges verbatim
- **Resilient Fallbacks:** 5-model Gemini retry chain + **deterministic non-AI calculator fallback** if all Gemini models fail or hit quota; **OSRM → Haversine** routing fallback; custom health query safety handler (e.g., `brainclot` preserves exact text, shows `108` alert & Neurology specialty, never substitutes Cataract Surgery); clear `404` notice on static hosts like Vercel.
- **Multimodal Bill & Prescription Explainer (`POST /api/carepilot/analyze-doc`):** Upload a `JPG`, `PNG`, `WebP`, or `PDF` (max 4 MB) after an explicit **DPDP-ready privacy consent gate** (temporary processing only, never stored on server).
- **Interactive Map (`Find Care`):** Live **Leaflet + OpenStreetMap** map with color-coded pins, clickable popups, server-side search over 30,273 hospitals, and OpenStreetMap nearby GPS refresh.
- **Plain-English UI & Multilingual Support:** Clear 6-card **"Everything You Can Do Here"** hub on Home, plain-English labels (replaced `OOP Simulator` jargon), and **EN | తె | हि** language toggle persisted for CarePilot.
- **Saved & Family Manager:** Save hospitals, estimates & journeys + add family members in `localStorage` with live annual spend tracking.

## Backend API (`server.js` — 13 Routes)
- `GET /api/health`, `GET /api/meta` (includes `provenanceTypes` schema)
- `GET /api/hospitals/search`, `GET /api/facilities/search`, `GET /api/treatments/search`
- `GET /api/tariffs/official`, `GET /api/medicines/search`
- `POST /api/estimate`, `POST /api/eligibility`, `POST /api/compare`, `POST /api/journey`
- `POST /api/carepilot`, `POST /api/carepilot/analyze-doc` (rate-limited: `25 req/min/IP`)

## Run Locally
**Prerequisites:** Node.js 20+ and a Google Gemini API key.

1. Copy `.env.example` to `.env` and add your `GEMINI_API_KEY` *(never commit `.env`)*.
2. Install dependencies and start the server:
   ```powershell
   npm install
   npm start
   ```
   *(Or double-click `start.bat` on Windows.)*
3. Open `http://localhost:8080` *(do **not** use the legacy static Vercel link or Live Server — `/api/carepilot` requires the Node backend)*.
4. Check syntax anytime: `npm run check`

## Human-Reviewed Verified Quotes Workflow
To add real Hyderabad phone/written quotes or official notifications:
1. Copy `stitch_carecost_ai/data/verifiedQuotes.example.csv` → `verifiedQuotes.csv`.
2. Fill verified rows with `sourceName`, `verifiedDate` (`YYYY-MM-DD`), and `priceType` (`hospital_quoted`, `user_bill_anonymized`, `official_cap`, or `official_scheme_ref`).
3. Preview & validate (dry run): `node server/import-quotes.js`
4. Write `verifiedQuotes.json` after human review: `node server/import-quotes.js --approve`

*(Scheme reimbursement rates tagged `official_scheme_ref` are kept strictly separate from private cash prices.)*

## Deploy to Google Cloud Run
```powershell
gcloud run deploy carecostai `
  --source . `
  --region asia-south1 `
  --allow-unauthenticated `
  --set-env-vars GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```
For production, store `GEMINI_API_KEY` in **Google Cloud Secret Manager** and set a Cloud Billing budget alert. Verify `https://<your-cloud-run-url>/api/health` returns `"geminiConfigured": true`.

## Data & Medical Disclaimer
- Curated procedure ranges are **sample benchmarks** — confirm actual package quotes directly with the hospital.
- CGHS, PM-JAY & Aarogyasri figures are **scheme reimbursement rates, NOT private cash prices**.
- Government directory listings (`realHospitals.json`) do **not** contain verified prices, insurance empanelment, or complete emergency flags (only 2 / 30,273 rows populated).
- For medical emergencies, call **108** immediately. CarePilot does not diagnose diseases or prescribe medicines.
