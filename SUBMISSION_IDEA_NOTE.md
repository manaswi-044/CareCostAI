# CareCostAI + CarePilot — Gemini 4 Sprints Idea Note

**Themes:** Health • Open Innovation / AI for India  
**Primary Demo Story:** *A Telugu-speaking family in Hyderabad planning cataract surgery for a 72-year-old parent on a tight budget.*  
**Stack:** Google Gemini API (`@google/genai`, 7 function-calling tools + multimodal) • Node.js/Express • Leaflet/OpenStreetMap • OSRM Road Routing • Google Cloud Run

---

## 1. Problem Statement
In India, families planning common procedures don't just struggle with hospital fees — they get hit by **non-payable consumables**, **room-rent cap proportionate deductions**, missed government schemes (**PM-JAY**, **Telangana Aarogyasri**, **CGHS**, **ESIC**, **Jan Aushadhi**), and **round-trip transport costs** across multiple clinic and follow-up visits. Official apps show empanelled hospitals and scheme caps, **not** the combined total cost a family will actually pay (treatment + travel + medicine alternatives) in their own language.

## 2. Solution: CareCostAI + CarePilot
**CareCostAI** is a plain-English, multilingual healthcare cost and full-journey navigation platform powered by **CarePilot**, a grounded **Gemini API** agent embedded on every page.

Rather than guessing prices, CarePilot runs **7 deterministic server-side tools**:
1. **`search_treatments`** — **18** Indian procedures & diagnostics (cost ranges, care paths, scheme references).
2. **`search_facilities`** — **19** curated benchmarked hospitals across **6 Indian metros** + **30,273** Indian government directory hospitals across **36 states/UTs** (171 invalid overseas coordinates filtered; directory listings honestly marked **price not available**).
3. **`estimate_out_of_pocket`** — deterministic calculator modeling hospital tier, ward/room-rent cap proportionate deduction, non-payable consumables, co-pay, and scheme support.
4. **`check_scheme_eligibility`** — indicative check across **13** national & state schemes (explicitly noting PM-JAY SECC 2011 / `beneficiary.nha.gov.in` verification).
5. **`compare_facilities`** — side-by-side comparison that never fabricates prices for unavailable specialties.
6. **`plan_treatment_journey`** — transparent **FIT /100** scoring (`Cost`, `Quality*`, `Distance`, `Scheme`), **city-tier & custom round-trip transport fares**, **live OSRM road-distance/time routing** (with Haversine fallback), budget fit, and full visit-by-visit timeline.
7. **`lookup_official_caps_and_generics`** — exact **NPPA DPCO 2013** ceiling prices (**2** cap groups, excl. GST) & **31** verified **PMBJP Jan Aushadhi** sample generic medicine references.

**Multimodal Bill & Prescription Explainer (`POST /api/carepilot/analyze-doc`):** Upload a photo or PDF (`JPG`/`PNG`/`WebP`/`PDF`, max 4 MB) after an explicit **DPDP-ready privacy consent gate**. Gemini lists only visible items, flags likely non-payable consumables, suggests billing-desk/TPA questions, and points out **Jan Aushadhi** generic alternatives to ask a doctor/pharmacist about.

## 3. Data Trust, Safety & Resilience
- **Strict provenance separation (`provenanceTypes` in `/api/meta`):** Distinguishes `official_cap`, `official_scheme_ref` *(scheme reimbursement, NEVER private cash price)*, `hospital_quoted`, `user_bill_anonymized`, `sample_benchmark`, and `not_available`.
- **Human-in-the-loop quote importer (`server/import-quotes.js`):** Validates CSV quotes, runs dry-run review first, and writes `verifiedQuotes.json` only on explicit `--approve` — ready to replace sample benchmarks with real Hyderabad hospital quotes.
- **Custom query safety:** Free-text conditions like `brainclot` preserve exact user text, trigger **`108` emergency guidance** + Neurology specialty, and hide unrelated Cataract cards.
- **Double fallback:** 5-model Gemini retry chain **plus deterministic non-AI calculator fallback** if all models fail or hit quota.
- **Privacy & Security:** API key stays strictly server-side (supports **Secret Manager** on Cloud Run), `25 req/min/IP` rate limiting, XSS-safe DOM rendering, and ephemeral document handling (not stored on server).

## 4. Next Steps (Post-Sprint)
- Collect and `--approve` real written/phone quotes for **Hyderabad (5 planned procedures × 20 hospitals)** via `verifiedQuotes.csv`.
- Test bill reading accuracy on consented anonymized bills and report measured error rates honestly.
- Add regional voice input/output and optional Firebase Auth + Firestore cross-device sync.
