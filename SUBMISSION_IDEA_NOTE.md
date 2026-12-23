# CareCostAI + CarePilot — Gemini 4 Sprints Idea Note

**Themes:** Health • Open Innovation / AI for India  
**Stack:** Google Gemini API (`@google/genai`, function calling + multimodal) • Node.js/Express • Leaflet/OpenStreetMap • Google Cloud Run

---

## 1. Problem Statement
In India, patients and families making urgent or planned medical decisions rarely know what a procedure will actually cost *out of pocket* before admission. Costs are scattered across hospital tariffs, private insurance rules (room-rent caps, proportionate deductions, non-payable consumables, co-pays), and government welfare schemes (**Ayushman Bharat PM-JAY**, **Telangana Aarogyasri**, **CGHS**, **ESIC**, **Jan Aushadhi**). Language barriers (English, Telugu, Hindi) and confusing hospital estimates make families vulnerable to unexpected medical bills.

## 2. Solution: CareCostAI + CarePilot
**CareCostAI** is a transparent healthcare affordability and navigation web platform, powered by **CarePilot**, an empathetic, strictly grounded **Gemini API** agent embedded across every screen.

Instead of giving generic chatbot advice or hallucinating hospital prices, CarePilot actively executes **server-side tool calls** over real structured datasets and deterministic cost/eligibility engines:

1. **`search_treatments`** — pulls Indian benchmark cost tiers, CGHS rates, PM-JAY & Aarogyasri packages.
2. **`search_facilities`** — queries curated cost-benchmarked Hyderabad hospitals (`pricesVerified: true`) **and** an in-memory index of **30,273 real Indian hospitals across 36 states/UTs** (`realHospitals.json`, clearly tagged `pricesVerified: false` so Gemini never fabricates prices).
3. **`estimate_out_of_pocket`** — runs the deterministic OOP engine incorporating hospital tier, room category, insurance co-pay, non-payable consumables, room-rent cap proportionate deductions, and govt scheme support.
4. **`check_scheme_eligibility`** — runs indicative eligibility checks across PM-JAY (including 70+ universal cover), Aarogyasri, CGHS, ESIC, and Jan Aushadhi.
5. **`compare_facilities`** — compares hospitals side by side and truthfully flags when a specialty isn't offered.
6. **`plan_treatment_journey`** — manages the **entire treatment journey**: ranks hospitals using a transparent **Best + Affordable + Nearest** weighted score tailored to the patient's financial condition and budget, estimates **round-trip transportation costs** across all visits (`bus`, `auto`, `cab`, `self`, `ambulance`) plus out-of-city attendant/stay buffers, and builds a step-by-step journey timeline (consult → diagnostics → procedure → recovery → follow-ups).

In addition, **Multimodal Bill & Prescription Explainer** (`POST /api/carepilot/analyze-doc`) lets users upload a photo or PDF of a hospital estimate or prescription. Gemini reads only visible line items, flags likely non-payable consumables, lists smart billing-desk/TPA questions, and highlights potential **Jan Aushadhi** generic medicine alternatives to ask a doctor or pharmacist about.

## 3. Why It's Built for India
- **Multilingual ready:** Header toggle switches CarePilot responses between **English (`EN`)**, **Telugu (`తె`)**, and **Hindi (`हि`)**.
- **Safety & transparency first:** Every estimate clearly distinguishes benchmark ranges from unverified directory listings, formats INR with the Indian numbering system (`₹1,40,000`), avoids diagnosing/prescribing, and directs emergencies to **108**.
- **Nationwide scale, mobile speed:** Indexing the 17.4 MB government hospital directory on the Cloud Run backend keeps mobile page loads fast via `GET /api/hospitals/search`.
- **Interactive OpenStreetMap view:** Live Leaflet map with color-coded `Govt / Trust / Private / Directory` markers and geolocation nearby refresh.

## 4. Technical Architecture & Google Cloud Run
- **Containerized single-service app (`Dockerfile`):** Node.js 20 Alpine image running Express on `$PORT` (`8080`), serving both the static frontend and REST/agent APIs.
- **Security:** `GEMINI_API_KEY` stays strictly server-side (supports **Secret Manager** on Cloud Run), per-IP rate limiting protects API quota, JSON body limits enforce upload caps, and the frontend escapes all AI/user text safely (no XSS sinks).
- **Live endpoints:** `/api/health`, `/api/meta`, `/api/hospitals/search`, `/api/facilities/search`, `/api/treatments/search`, `/api/estimate`, `/api/eligibility`, `/api/compare`, `/api/journey`, `/api/carepilot`, `/api/carepilot/analyze-doc`.

## 5. Planned Next Steps (Post-Sprint)
- Integrate verified state/PM-JAY empanelment feeds and live CGHS/NPPA tariff updates.
- Add regional voice input/output for low-literacy accessibility.
- Persist family profiles securely via Google Cloud Auth + Firestore.
- Add hospital-verified tariff contributions and automated evaluation tests for Gemini tool-calling accuracy.
