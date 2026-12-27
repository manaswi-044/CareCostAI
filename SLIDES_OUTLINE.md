# CareCostAI + CarePilot — Slide Deck Outline (8 Slides, Judge-Focused)

Designed around **one clear story** (*a Telugu-speaking family in Hyderabad planning cataract surgery on a tight budget*) and verified live repo capabilities.

---

### Slide 1: Title
- **Title:** CareCostAI + CarePilot
- **Subtitle:** Full-Journey Healthcare Cost & Navigation for India — Treatment, Travel & What You Actually Pay
- **Tagline:** Health • Open Innovation / AI for India • Built with Google Gemini API & Google Cloud Run
- **Footer:** Live Cloud Run URL: `https://<your-cloud-run-url>` | GitHub: `manaswi-044/CareCostAI`

---

### Slide 2: The Real Problem & Our Target User
- **Target User (Pilot Focus):** Low- to middle-income families in **Hyderabad** planning common procedures (starting with **cataract surgery for a 72-year-old parent**).
- **Why Families Get Surprised:**
  1. Hidden gaps: **non-payable consumables**, **co-pays**, and **room-rent cap proportionate deductions**.
  2. Multi-visit **round-trip transport costs** left out of hospital estimates.
  3. Missed support across **13 govt schemes** (PM-JAY, Aarogyasri, CGHS, ESIC) & **Jan Aushadhi** generic savings.

---

### Slide 3: Why Not Just the Official Ayushman App?
| Capability | Official Scheme Apps | **CareCostAI + CarePilot** |
|---|---|---|
| Hospital list & scheme cap | Yes | Yes (**30,273** directory hospitals + **19** curated metro benchmarks) |
| Treatment + **round-trip transport** total | No | **Yes** (`bus/auto/cab/ambulance` + live **OSRM** road routes) |
| Room-rent penalty & consumables calculator | No | **Yes** (plain-English **"What Will I Actually Pay?"**) |
| Bill/prescription photo reading + generics | No | **Yes** (DPDP consent gate + **NPPA/PMBJP** lookup) |
| English / Telugu / Hindi guided AI chat | No | **Yes** (grounded Gemini tool calling) |

---

### Slide 4: How CarePilot Works (7 Grounded Gemini Tools)
`User Prompt / Language / Page Context` → `POST /api/carepilot (Cloud Run)` → `Gemini API` ⇄ **7 Deterministic Tools**:
1. `search_treatments` (**18** procedures & diagnostics)
2. `search_facilities` (**19** curated metro + **30,273** national directory)
3. `estimate_out_of_pocket` (tier, room cap, consumables, co-pay)
4. `check_scheme_eligibility` (**13** schemes, SECC 2011 indicative notice)
5. `compare_facilities` (never fakes unavailable specialties)
6. `plan_treatment_journey` (transparent **FIT /100** score + **OSRM** road travel + timeline)
7. `lookup_official_caps_and_generics` (**2** NPPA cap groups + **31** Jan Aushadhi sample refs)

---

### Slide 5: Trust, Provenance & Privacy Guardrails
- **Honest Data Provenance:** `official_cap` (NPPA excl. GST) • `official_scheme_ref` *(NOT private cash price)* • `hospital_quoted` • `user_bill_anonymized` • `sample_benchmark` • `not_available` (never AI-guessed).
- **Human-in-the-Loop Importer:** `verifiedQuotes.csv` → `node server/import-quotes.js` (dry run) → `--approve` writes `verifiedQuotes.json`.
- **DPDP-Ready Upload Consent Gate:** Explicit notice before any bill/prescription is sent to Gemini (temporary only, never stored on server).
- **Medical Safety:** Emergency **`108` override** + custom-query honesty (`brainclot` → Neurology + `108`, never substitutes Cataract Surgery).

---

### Slide 6: Live Demo Story (Hyderabad Cataract Journey)
1. Toggle **`తె` (Telugu)** on Home Dashboard (also note the clear 6-card **"Everything You Can Do Here"** hub).
2. CarePilot: *"Plan my cataract journey in Hyderabad under ₹5,000 by auto"* → shows tool badges, **Treatment + 4 auto round trips**, and transparent **FIT /100** breakdown (`Cost`, `Quality*`, `Distance`, `Scheme`).
3. Upload **1 anonymized hospital bill / prescription** via **📎** → consent gate → non-payable consumables + **Jan Aushadhi** eye-drop note.
4. Bonus safety check: type **`brainclot`** → exact query banner, **`108` alert**, no fake cataract price!

---

### Slide 7: Architecture & Resilience (Google Cloud Run)
- **Single-container Cloud Run service (`node:20-alpine`, port 8080):** Express serves static UI + **13 REST APIs** (`GEMINI_API_KEY` strictly server-side / Secret Manager, `25 req/min/IP` rate limit).
- **Zero-crash fallbacks:**
  - **5-model Gemini retry chain** + **deterministic non-AI calculator fallback** if all Gemini models fail/hit quota
  - **OSRM live road routing → Haversine** straight-line fallback (`2.5s` timeout)
  - **Leaflet/OSM map** (171 invalid overseas directory coords filtered)

---

### Slide 8: Honest Roadmap (Hyderabad First)
1. Collect & `--approve` real written/phone quotes for **Hyderabad (5 planned procedures × 20 hospitals)**.
2. Run & publish evaluation results on **5–10 real users + anonymized bills** (including errors).
3. Add regional voice input/output & optional Auth/Firestore sync before expanding to the next city.
- **Try Live:** `https://<your-cloud-run-url>` | **Code:** `https://github.com/manaswi-044/CareCostAI`
