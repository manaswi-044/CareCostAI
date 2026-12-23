// Official Indian Government Healthcare Price Caps & Generic Medicine References
// Sources:
//   - NPPA (National Pharmaceutical Pricing Authority): https://www.nppa.gov.in
//   - PMBI / Jan Aushadhi (PMBJP): https://www.pmbi.co.in | http://janaushadhi.gov.in
//   - AB PM-JAY (National Health Authority): https://pmjay.gov.in | https://beneficiary.nha.gov.in
//
// Drop-in full catalog support:
//   Download the official PMBJP Product & MRP List CSV/JSON from pmbi.co.in and save it as:
//     stitch_carecost_ai/data/janAushadhiCatalog.csv  (or .json)
//   The Node server automatically loads and indexes it on startup.

const officialTariffs = {
  nppaCaps: {
    'coronary-stents': {
      id: 'coronary-stents',
      category: 'Cardiology — Coronary Stents',
      treatmentIds: ['angioplasty'],
      regulation: 'DPCO 2013 — NPPA WPI-adjusted notification dated March 25, 2026',
      effectivePeriod: 'April 1, 2026 – March 31, 2027',
      taxNote: 'Ceiling prices are EXCLUDING GST. Hospitals may add actual applicable GST only.',
      mandatoryRule: 'Hospitals must itemize stent category (BMS/DES), brand, manufacturer/importer, batch number, and capped price separately on the bill.',
      source: 'National Pharmaceutical Pricing Authority (NPPA), Govt. of India',
      sourceUrl: 'https://www.nppa.gov.in',
      items: [
        { name: 'Bare Metal Stent (BMS)', unit: 'per unit', ceilingPriceInr: 10762.15 },
        { name: 'Drug-Eluting Stent (DES), incl. metallic DES, BVS & biodegradable stents', unit: 'per unit', ceilingPriceInr: 39186.03 }
      ],
      previousYearRef: {
        effectivePeriod: 'April 1, 2025 – March 31, 2026',
        bmsInr: 10692.69,
        desInr: 38933.14
      }
    },
    'knee-implants': {
      id: 'knee-implants',
      category: 'Orthopaedics — Primary Knee Replacement System',
      treatmentIds: ['knee-replacement'],
      regulation: 'DPCO 2013 (Para 19) — NPPA Orthopedic Knee Implant Ceiling Price Orders',
      effectivePeriod: 'Extended & active cap order (verify latest WPI notification on nppa.gov.in)',
      taxNote: 'Ceiling prices are EXCLUDING 5% GST.',
      mandatoryRule: 'Hospitals must itemize brand, material (CoCr / Titanium / OxZr), and NPPA ceiling price for each implant component on the final bill.',
      source: 'National Pharmaceutical Pricing Authority (NPPA), Govt. of India',
      sourceUrl: 'https://www.nppa.gov.in',
      items: [
        { name: 'Femoral Component — Titanium Alloy (all variants, coated)', unit: 'per component', ceilingPriceInr: 51562.94 },
        { name: 'Femoral Component — Oxidized Zirconium (OxZr)', unit: 'per component', ceilingPriceInr: 51562.94 },
        { name: 'Femoral Component — Hi-Flex Variant', unit: 'per component', ceilingPriceInr: 34419.66 },
        { name: 'Femoral Component — Cobalt Chromium (CoCr)', unit: 'per component', ceilingPriceInr: 32063.79 },
        { name: 'Tibial Tray — Titanium Alloy (all variants, coated)', unit: 'per component', ceilingPriceInr: 32316.68 },
        { name: 'Tibial Tray — Oxidized Zirconium (OxZr)', unit: 'per component', ceilingPriceInr: 32316.68 },
        { name: 'Tibial Tray — Cobalt Chromium (CoCr)', unit: 'per component', ceilingPriceInr: 22613.69 },
        { name: 'Articulating Surface / Insert (Any Material)', unit: 'per component', ceilingPriceInr: 12711.05 },
        { name: 'Patella (Any Material)', unit: 'per component', ceilingPriceInr: 5443.79 },
        { name: 'Mono-block (Tibial tray + insert combined)', unit: 'per unit', ceilingPriceInr: 17249.76 }
      ]
    }
  },

  pmjayReferences: {
    'cataract-surgery': {
      treatmentId: 'cataract-surgery',
      scheme: 'Ayushman Bharat PM-JAY (HBP 2.2 / master iterations)',
      indicativeRangeInr: '₹6,500 – ₹25,000',
      notes: 'Covers SICS / Phacoemulsification with standard IOL depending on technique, lens type, and city tier/NABH status.',
      sourceUrl: 'https://pmjay.gov.in'
    },
    'knee-replacement': {
      treatmentId: 'knee-replacement',
      scheme: 'Ayushman Bharat PM-JAY (HBP 2.2 / master iterations)',
      indicativeRangeInr: '₹80,000 – ₹1,20,000 per knee',
      notes: 'Bundled surgical package incl. standard implant, OT, 4–7 day stay & basic physio. Premium/robotic upgrades may require voluntary top-up.',
      sourceUrl: 'https://pmjay.gov.in'
    },
    'angioplasty': {
      treatmentId: 'angioplasty',
      scheme: 'Ayushman Bharat PM-JAY (HBP 2.2 / master iterations)',
      indicativeRangeInr: '₹65,000 – ₹85,000+ (single stent)',
      notes: 'Includes diagnostic angiogram, procedure consumables, and standard DES placement; double stent mapped separately.',
      sourceUrl: 'https://pmjay.gov.in'
    },
    'hemodialysis': {
      treatmentId: 'hemodialysis',
      scheme: 'Ayushman Bharat PM-JAY (HBP 2.2 / PM-NDP)',
      indicativeRangeInr: '₹1,500 – ₹2,000+ per session',
      notes: 'Cashless daycare session incl. dialyzer, tubing, needles, heparin/saline & consult. AV fistula/Permcath coded separately.',
      sourceUrl: 'https://pmjay.gov.in'
    }
  },

  // Verified sample reference list of common PMBJP (Jan Aushadhi) generics sourced from pmbi.co.in.
  // Prices are approximate PMBI MRP benchmarks and may shift slightly between tender revisions.
  janAushadhiMeta: {
    source: 'Pharmaceuticals & Medical Devices Bureau of India (PMBI — PMBJP)',
    sourceUrl: 'https://www.pmbi.co.in',
    portalUrl: 'http://janaushadhi.gov.in',
    basketSizeNote: '2,450+ products in full official PMBJP basket (drop official CSV/JSON into stitch_carecost_ai/data/janAushadhiCatalog.csv to index the complete catalog).',
    disclaimer: 'Approximate PMBJP MRPs from public rate references. Verify exact current MRP & stock at the nearest Jan Aushadhi Kendra or Janaushadhi Sugam app.'
  },
  janAushadhiSample: [
    { genericName: 'Paracetamol Tablets IP 500 mg', therapeuticGroup: 'Analgesic / Antipyretic', unitSize: "10's", mrpInr: 7.00, mrpRange: '₹7.00', relatedTreatments: ['cataract-surgery', 'knee-replacement', 'normal-delivery', 'laparoscopic-cholecystectomy'] },
    { genericName: 'Paracetamol Tablets IP 650 mg', therapeuticGroup: 'Analgesic / Antipyretic', unitSize: "15's", mrpInr: 15.00, mrpRange: '₹15.00', relatedTreatments: ['knee-replacement', 'normal-delivery', 'laparoscopic-cholecystectomy'] },
    { genericName: 'Aceclofenac 100mg + Paracetamol 325mg Tablets', therapeuticGroup: 'Analgesic / Anti-inflammatory', unitSize: "10's", mrpInr: 10.00, mrpRange: '₹10.00', relatedTreatments: ['knee-replacement', 'mri-knee'] },
    { genericName: 'Ibuprofen 400mg + Paracetamol 325mg Tablets', therapeuticGroup: 'Analgesic / Anti-inflammatory', unitSize: "10's", mrpInr: 8.00, mrpRange: '₹8.00', relatedTreatments: ['knee-replacement', 'normal-delivery'] },
    { genericName: 'Diclofenac Sodium Gastro-Resistant Tablets 50 mg', therapeuticGroup: 'Analgesic / Anti-inflammatory', unitSize: "10's", mrpInr: 5.50, mrpRange: '₹5.50', relatedTreatments: ['knee-replacement', 'mri-knee'] },
    { genericName: 'Diclofenac Gel 1.16% w/w', therapeuticGroup: 'Topical Pain Relief', unitSize: '15 g', mrpInr: 8.20, mrpRange: '₹8.20', relatedTreatments: ['knee-replacement', 'mri-knee'] },
    { genericName: 'Atorvastatin Tablets IP 10 mg', therapeuticGroup: 'Cardiology / Statin', unitSize: "10's", mrpInr: 7.29, mrpRange: '₹6.56 – ₹8.02', relatedTreatments: ['angioplasty'] },
    { genericName: 'Atorvastatin Tablets IP 20 mg', therapeuticGroup: 'Cardiology / Statin', unitSize: "10's", mrpInr: 12.17, mrpRange: '₹11.00 – ₹13.33', relatedTreatments: ['angioplasty'] },
    { genericName: 'Clopidogrel Tablets IP 75 mg', therapeuticGroup: 'Cardiology / Antiplatelet', unitSize: "10's", mrpInr: 17.79, mrpRange: '₹15.00 – ₹20.57', relatedTreatments: ['angioplasty'] },
    { genericName: 'Pantoprazole Gastro-Resistant Tablets IP 40 mg', therapeuticGroup: 'Gastro / PPI', unitSize: "10's", mrpInr: 10.13, mrpRange: '₹9.00 – ₹11.25', relatedTreatments: ['angioplasty', 'knee-replacement', 'laparoscopic-cholecystectomy'] },
    { genericName: 'Glimepiride Tablets IP 1 mg', therapeuticGroup: 'Anti-Diabetic', unitSize: "10's", mrpInr: 4.40, mrpRange: '₹4.40', relatedTreatments: [] },
    { genericName: 'Glimepiride Tablets IP 2 mg', therapeuticGroup: 'Anti-Diabetic', unitSize: "10's", mrpInr: 5.50, mrpRange: '₹5.50', relatedTreatments: [] },
    { genericName: 'Dapagliflozin Tablets 10 mg', therapeuticGroup: 'Anti-Diabetic / Cardiac-Renal', unitSize: "10's", mrpInr: 32.00, mrpRange: '₹32.00', relatedTreatments: ['hemodialysis', 'angioplasty'] },
    { genericName: 'Metformin Hydrochloride Tablets IP 500 mg', therapeuticGroup: 'Anti-Diabetic', unitSize: "10's", mrpInr: 6.00, mrpRange: '₹6.00', relatedTreatments: [] },
    { genericName: 'Amoxycillin Capsules IP 250 mg', therapeuticGroup: 'Antibiotic', unitSize: "10's", mrpInr: 23.00, mrpRange: '₹20.00 – ₹26.00', relatedTreatments: ['root-canal-crown', 'appendectomy'] },
    { genericName: 'Amoxycillin Capsules IP 500 mg', therapeuticGroup: 'Antibiotic', unitSize: "10's", mrpInr: 37.00, mrpRange: '₹37.00', relatedTreatments: ['root-canal-crown', 'appendectomy', 'laparoscopic-cholecystectomy'] },
    { genericName: 'Azithromycin Tablets IP 250 mg', therapeuticGroup: 'Antibiotic', unitSize: "10's", mrpInr: 61.50, mrpRange: '₹53.00 – ₹70.00', relatedTreatments: ['ct-scan-chest'] },
    { genericName: 'Azithromycin Tablets IP 500 mg', therapeuticGroup: 'Antibiotic', unitSize: "10's", mrpInr: 120.50, mrpRange: '₹105.00 – ₹136.00', relatedTreatments: ['ct-scan-chest'] },
    { genericName: 'Montelukast Sodium Tablets IP 10 mg', therapeuticGroup: 'Respiratory / Allergy', unitSize: "10's", mrpInr: 10.50, mrpRange: '₹10.00 – ₹11.00', relatedTreatments: [] },
    { genericName: 'Montelukast 10 mg + Levocetirizine 5 mg Tablets', therapeuticGroup: 'Respiratory / Allergy', unitSize: "10's", mrpInr: 17.00, mrpRange: '₹14.00 – ₹20.00', relatedTreatments: [] },
    { genericName: 'Amlodipine Tablets IP 5 mg', therapeuticGroup: 'Cardiology / Blood Pressure', unitSize: "10's", mrpInr: 2.75, mrpRange: '₹2.50 – ₹3.00', relatedTreatments: ['angioplasty', 'coronary-angiography'] },
    { genericName: 'Telmisartan Tablets IP 20 mg', therapeuticGroup: 'Cardiology / Blood Pressure', unitSize: "10's", mrpInr: 10.50, mrpRange: '₹10.50', relatedTreatments: ['angioplasty', 'coronary-angiography'] },
    { genericName: 'Telmisartan Tablets IP 40 mg', therapeuticGroup: 'Cardiology / Blood Pressure', unitSize: "10's", mrpInr: 11.50, mrpRange: '₹10.00 – ₹13.00', relatedTreatments: ['angioplasty', 'coronary-angiography'] },
    { genericName: 'Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg Tablets', therapeuticGroup: 'Cardiology / Blood Pressure', unitSize: "10's", mrpInr: 20.50, mrpRange: '₹18.00 – ₹23.00', relatedTreatments: ['angioplasty'] },
    { genericName: 'Aspirin Enteric Coated Tablets IP 75 mg', therapeuticGroup: 'Cardiology / Antiplatelet', unitSize: "14's", mrpInr: 2.00, mrpRange: '₹2.00', relatedTreatments: ['angioplasty', 'coronary-angiography'] },
    { genericName: 'Aspirin Tablets IP 150 mg', therapeuticGroup: 'Cardiology / Antiplatelet', unitSize: "14's", mrpInr: 2.00, mrpRange: '₹2.00', relatedTreatments: ['angioplasty', 'coronary-angiography'] },
    { genericName: 'Omeprazole Gastro-Resistant Capsules IP 20 mg', therapeuticGroup: 'Gastro / PPI', unitSize: "10's", mrpInr: 9.45, mrpRange: '₹9.00 – ₹9.90', relatedTreatments: ['laparoscopic-cholecystectomy', 'hernia-repair', 'appendectomy'] },
    { genericName: 'Omeprazole 20 mg + Domperidone 10 mg Capsules', therapeuticGroup: 'Gastro / Anti-Reflux', unitSize: "10's", mrpInr: 10.50, mrpRange: '₹10.00 – ₹11.00', relatedTreatments: ['laparoscopic-cholecystectomy'] },
    { genericName: 'Ondansetron Tablets IP 4 mg', therapeuticGroup: 'Anti-Emetic / Supportive Care', unitSize: "10's", mrpInr: 5.90, mrpRange: '₹5.00 – ₹6.81', relatedTreatments: ['chemotherapy-cycle', 'laparoscopic-cholecystectomy', 'c-section-delivery'] },
    { genericName: 'Calcium Carbonate + Vitamin D3 Tablets', therapeuticGroup: 'Maternal / Bone Health', unitSize: "10's", mrpInr: 5.50, mrpRange: '₹5.00 – ₹6.00', relatedTreatments: ['normal-delivery', 'c-section-delivery', 'knee-replacement', 'hip-replacement'] },
    { genericName: 'Folic Acid Tablets IP 5 mg', therapeuticGroup: 'Maternal / Supplement', unitSize: "10's / 15's", mrpInr: 3.00, mrpRange: '₹2.00 – ₹4.00', relatedTreatments: ['normal-delivery', 'c-section-delivery'] }
  ]
};

if (typeof window !== 'undefined') {
  window.CareCostOfficialTariffs = officialTariffs;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = officialTariffs;
}
