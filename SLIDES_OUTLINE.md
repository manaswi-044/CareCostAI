# CareCostAI + CarePilot — Slide Deck Outline (8–10 Slides)

Use this outline directly for your **Gemini 4 Sprints** application slides (Google Slides / Canva / PowerPoint).

---

### Slide 1: Title
- **Title:** CareCostAI + CarePilot
- **Subtitle:** Know Your Healthcare Costs Before You Pay — Grounded AI Care Navigation for India
- **Tagline:** Health & Open Innovation / AI for India • Built with Google Gemini API & Google Cloud Run
- **Footer:** Live Cloud Run URL: `https://<your-cloud-run-url>` | Team name & city

---

### Slide 2: The Problem
- **Headline:** Medical bills in India catch families off guard.
- **3 Crisp Points:**
  1. Hidden out-of-pocket gaps: **non-payable consumables**, **co-pays**, and **room-rent cap proportionate deductions**.
  2. Fragmented public support: families miss **PM-JAY (₹5L)**, **Aarogyasri (₹10L)**, **CGHS**, **ESIC**, and **Jan Aushadhi (50–90% generic savings)**.
  3. Language & information friction when comparing hospitals under stress.

---

### Slide 3: Our Solution
- **Headline:** One transparent platform + **CarePilot**, a grounded Gemini agent.
- **Left:** Existing 6-screen responsive UI (Home, Cost Estimator, Find Care Map, Govt Schemes, OOP Simulator, Saved & Family).
- **Right:** Floating **CarePilot** chat accessible on every page — understands treatment, city, budget, age, income, insurance, and language (**EN | తె | हि**).
- **Visual:** Screenshot of Home Dashboard + open CarePilot panel.

---

### Slide 4: How CarePilot Works (Gemini Tool Calling)
- **Headline:** Grounded AI — never guesses prices or empanelment.
- **Flow Diagram:**
  `User Prompt / Context / Language` → `POST /api/carepilot (Cloud Run)` → `Gemini 3.5 Flash-Lite` ⇄ **6 Server-Side Tools**:
  - `search_treatments` (cost tiers, CGHS, PM-JAY, Aarogyasri)
  - `search_facilities` (curated Hyderabad benchmarks + **30,273** Indian hospitals)
  - `estimate_out_of_pocket` (tier, room cap penalty, consumables, co-pay)
  - `check_scheme_eligibility` (PM-JAY 70+, Aarogyasri, CGHS, ESIC, Jan Aushadhi)
  - `compare_facilities` (side-by-side, flags unavailable specialties)
  - `plan_treatment_journey` (best + affordable + nearest hospital score + round-trip transport cost + full care timeline)
- **Trust Badge:** Clear separation between `pricesVerified: true` (curated benchmarks) and `pricesVerified: false` (national directory listings).

---

### Slide 5: Multimodal Bill & Prescription Explainer
- **Headline:** Upload a hospital estimate or prescription → understand it in seconds.
- **What Gemini Reads:** Visible line items from `JPG`, `PNG`, `WebP`, or `PDF` uploads via `POST /api/carepilot/analyze-doc`.
- **What Families Get:**
  - Grouped cost breakdown (procedure, room, diagnostics, medicines, consumables)
  - Likely non-payable consumables flagged early
  - Smart billing-desk / TPA questions before paying
  - Generic **Jan Aushadhi** alternatives to discuss with a doctor/pharmacist *(no diagnosis or dosage changes)*

---

### Slide 6: Real Data & Interactive Affordability Map
- **Headline:** From local cost benchmarks to all-India hospital discovery.
- **Key Numbers (from actual repo):**
  - **30,273** hospitals indexed across **36 states/UTs** (server-side in-memory search — no 17.4 MB download on mobile)
  - **7** benchmarked procedures & **8** curated Hyderabad facilities
  - **5** government schemes & **5** insurer rules
- **Visual:** Screenshot of **Find Care** live **Leaflet + OpenStreetMap** map with color-coded `Govt / Trust / Private / Directory` pins & OpenStreetMap nearby refresh.

---

### Slide 7: Architecture & Google Cloud Run Deployment
- **Headline:** Fast, secure, single-container deployment on Cloud Run.
- **Diagram:**
  `Mobile/Desktop Browser` → **Google Cloud Run (`node:20-alpine`, port 8080)** →
  - Static frontend (`stitch_carecost_ai/`)
  - Express REST API (`/api/health`, `/api/hospitals/search`, `/api/estimate`, `/api/eligibility`, `/api/compare`)
  - **Gemini API** (`@google/genai`, key isolated on server / Secret Manager)
- **Safety:** Rate limiting, strict upload limits, XSS-safe DOM rendering, `108` emergency guidance.

---

### Slide 8: Live Demo Flow (for Judges)
1. **Home → Language toggle (`తె` / `हि` / `EN`)** → multilingual CarePilot response.
2. **CarePilot:** *"Cataract surgery under ₹15,000 in Hyderabad"* → tool badges (`Treatments`, `Facilities`, `Cost Estimate`) + clickable **Open Estimator** link.
3. **CarePilot:** *"Do I qualify for PM-JAY? Age 68, income ₹2 lakh"* → scheme matching + official portal link.
4. **CarePilot:** *"Find hospitals in Pune"* → real directory results + honest unverified-tariff note.
5. **Estimator → Explain with CarePilot** button → contextual explanation + room-rent penalty insight.
6. **Upload a sample hospital bill / prescription** → multimodal breakdown.

---

### Slide 9: Impact & Responsible AI
- **Impact:** Reduces surprise medical bills, surfaces free/subsidized govt care, improves health-finance literacy in English, Telugu, and Hindi.
- **Responsible AI Guardrails:**
  - Zero fabricated hospital tariffs or diagnoses
  - Explicit benchmark/directory disclaimers on every screen & response
  - Emergency safety fallback (`108`)
  - Privacy-first local family profile storage (`localStorage`) + server-side API key protection

---

### Slide 10: Roadmap & Closing
- **Next Steps:** Live PM-JAY/state empanelment APIs • Voice input/output • Cloud Auth + Firestore family sync • Automated Gemini tool-eval suite
- **Call to Action:** Try the live Cloud Run prototype + inspect the code on GitHub (`https://github.com/manaswi-044/CareCostAI`).
