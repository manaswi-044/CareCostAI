// Indian Government Healthcare Schemes & Welfare Financial Assistance Dataset
const governmentSchemes = [
  {
    id: "pmjay",
    name: "Ayushman Bharat PM-JAY (Pradhan Mantri Jan Arogya Yojana)",
    shortName: "Ayushman Bharat PM-JAY",
    tagline: "World's largest government-funded health assurance scheme",
    badge: "Central Govt • 100% Cashless",
    sponsor: "Government of India (National Health Authority)",
    coverageLimit: "₹5,00,000 per family / year",
    coverageAmountNum: 500000,
    cashless: true,
    color: "#006194",
    icon: "health_and_safety",
    whoItsFor: "Bottom 40% vulnerable families identified under SECC 2011 data, NFSA ration card holders, and all Indian senior citizens aged 70+ regardless of income.",
    eligibilityOverview: "Automatically eligible if name appears on PM-JAY database or family possesses an eligible NFSA ration card, or any citizen aged 70 and above.",
    incomeCeilingAnnual: 250000,
    benefits: [
      "1,949+ medical & surgical procedures covered cashless",
      "Includes pre-hospitalization (3 days) & post-hospitalization (15 days medicines)",
      "Zero registration fees, zero medicine charges, zero implant surcharges at empanelled centres",
      "Universal coverage for senior citizens aged 70+ without waiting period"
    ],
    procedureSupport: {
      "cataract-surgery": "Full package covered up to ₹20,000 (Daycare + Monofocal IOL)",
      "knee-replacement": "Covered up to ₹1,40,000 per knee at empanelled tertiary centres",
      "normal-delivery": "Covered 100% up to ₹15,000 package",
      "hemodialysis": "Covered 100% (National Dialysis Programme integration)",
      "mri-knee": "Covered when bundled with inpatient/daycare pre-auth",
      "angioplasty": "Covered up to ₹90,000 - ₹1,20,000 per stent package",
      "lap-cholecystectomy": "Covered up to ₹42,000 package"
    },
    howItReducesOOP: "Replaces standard hospital billing with standardized pre-authorized national package rates, bringing patient out-of-pocket costs to ₹0 at participating hospitals.",
    officialPortal: "https://beneficiary.nha.gov.in/",
    helpdesk: "National Helpline: 14555",
    matchingRules: {
      minAge: 0,
      maxIncome: 250000,
      rationCardTypes: ["BPL", "Antyodaya (AAY)", "White Ration Card", "Food Security Card"],
      seniorCitizenExemption: true // 70+ eligible regardless of income
    }
  },
  {
    id: "aarogyasri",
    name: "Telangana Rajiv Aarogyasri Health Scheme",
    shortName: "Aarogyasri (Telangana)",
    tagline: "Comprehensive tertiary health protection for Telangana families",
    badge: "Telangana State • ₹10 Lakh Cover",
    sponsor: "Government of Telangana (Aarogyasri Health Care Trust)",
    coverageLimit: "₹10,00,000 per family / year",
    coverageAmountNum: 1000000,
    cashless: true,
    color: "#006a61",
    icon: "verified_user",
    whoItsFor: "Families residing in Telangana holding a valid Food Security Card (White Ration Card), state government employees, and journalists.",
    eligibilityOverview: "Must possess an active Telangana Food Security Card (FSC) or Aarogyasri Health Card. Annual household income below ₹2,00,000 in rural or ₹2,50,000 in urban areas.",
    incomeCeilingAnnual: 250000,
    benefits: [
      "1,672 identified surgical and medical treatments covered",
      "Free follow-up consultations and prescription medicines for 1 year post-surgery",
      "Transportation allowance provided for patients undergoing major surgeries",
      "Dedicated Aarogya Mithra assistance counters at every empanelled hospital"
    ],
    procedureSupport: {
      "cataract-surgery": "100% free with Foldable IOL (up to ₹18,000 package)",
      "knee-replacement": "Covered 100% at government & empanelled trust centres",
      "normal-delivery": "100% Free + KCR Kit nutritional incentive",
      "hemodialysis": "100% free lifelong dialysis sessions with free EPO injections",
      "mri-knee": "Free if prescribed by empanelled government doctor",
      "angioplasty": "100% cashless treatment with approved DES stent",
      "lap-cholecystectomy": "100% covered package (code GEN-LAP-01)"
    },
    howItReducesOOP: "Completely eliminates hospital bed, surgery, anesthesia, and implant fees at participating private and public hospitals for registered cardholders.",
    officialPortal: "https://aarogyasri.telangana.gov.in/",
    helpdesk: "Toll-Free: 104 / 1800 599 4455",
    matchingRules: {
      states: ["Telangana", "Andhra Pradesh"],
      maxIncome: 250000,
      rationCardTypes: ["White Ration Card", "Food Security Card", "Aarogyasri Card"]
    }
  },
  {
    id: "cghs",
    name: "Central Government Health Scheme (CGHS)",
    shortName: "CGHS",
    tagline: "Comprehensive healthcare for Central Government employees and pensioners",
    badge: "Central Employees & Pensioners",
    sponsor: "Ministry of Health & Family Welfare, Govt. of India",
    coverageLimit: "Full package as per prescribed CGHS tariff rates",
    coverageAmountNum: 750000,
    cashless: true,
    color: "#006947",
    icon: "shield_with_heart",
    whoItsFor: "Current and retired Central Government civil servants, autonomous bodies staff, sitting and ex-MPs, and eligible dependents.",
    eligibilityOverview: "Possession of a plastic CGHS Beneficiary Card linked with primary employee/pensioner service book number.",
    incomeCeilingAnnual: null,
    benefits: [
      "Both OPD (doctor visits, diagnostic scans) and Inpatient treatments covered",
      "Subsidized capped package rates across NABH/NABL private empanelled hospitals",
      "Cashless hospitalization for pensioners; reimbursement/cashless for serving staff",
      "Lifelong wellness centre supply of branded & generic chronic medications"
    ],
    procedureSupport: {
      "cataract-surgery": "CGHS tariff: ₹14,500 + standard IOL allowance",
      "knee-replacement": "CGHS package: ₹1,60,000 to ₹1,90,000",
      "normal-delivery": "CGHS package: ₹30,000 to ₹40,000",
      "hemodialysis": "CGHS fixed rate: ₹1,400 per session",
      "mri-knee": "CGHS approved rate: ₹2,500 (vs ₹8,000 commercial)",
      "angioplasty": "CGHS capped rate: ₹1,45,000 including single DES stent",
      "lap-cholecystectomy": "CGHS rate: ₹36,000 package"
    },
    howItReducesOOP: "Caps all hospital bill line items to strict government schedule rates, preventing private hospital surcharge inflation.",
    officialPortal: "https://cghs.nic.in/",
    helpdesk: "CGHS Helpline: 1800 208 8900",
    matchingRules: {
      employment: ["Central Government", "Pensioner", "Defense Civilian", "Autonomous Central Body"]
    }
  },
  {
    id: "esic",
    name: "Employees' State Insurance (ESIC)",
    shortName: "ESIC Health Protection",
    tagline: "Social security and healthcare for organized sector workers",
    badge: "Formal Workforce & Families",
    sponsor: "Ministry of Labour & Employment, Govt. of India",
    coverageLimit: "100% Medical Care Without Upper Monetary Limit",
    coverageAmountNum: 1000000,
    cashless: true,
    color: "#006f66",
    icon: "domain_verification",
    whoItsFor: "Employees drawing monthly wages up to ₹21,000 (₹25,000 for persons with disabilities) in factories and notified commercial establishments.",
    eligibilityOverview: "Active ESIC Insurance Number (IP Card) with statutory employer/employee monthly contribution made for at least 78 days in the contribution period.",
    incomeCeilingAnnual: 252000,
    benefits: [
      "Full medical care for insured worker and dependent family members from day 1",
      "Cash sickness benefit of 70% of wages during temporary disablement / hospitalization",
      "Maternity benefit of 100% wages for 26 weeks for female beneficiaries",
      "Referral to tie-up super-specialty private hospitals at zero patient expense"
    ],
    procedureSupport: {
      "cataract-surgery": "100% free at ESIC Model Hospitals & tie-up centres",
      "knee-replacement": "Full cashless coverage upon super-specialty tie-up referral",
      "normal-delivery": "100% free + 26 weeks paid maternity leave",
      "hemodialysis": "Free sessions at ESIC tie-up dialysis centres",
      "mri-knee": "100% covered upon in-house radiologist requisition",
      "angioplasty": "100% cashless tie-up authorization",
      "lap-cholecystectomy": "100% free surgical care"
    },
    howItReducesOOP: "Provides zero-deductible healthcare with full wage replacement protection during surgical recovery.",
    officialPortal: "https://www.esic.gov.in/",
    helpdesk: "Toll Free: 1800 11 2526",
    matchingRules: {
      maxIncome: 252000,
      employment: ["Organized Sector Worker", "Factory Worker", "Retail / Private Firm Staff (Wage <= 21k/mo)"]
    }
  },
  {
    id: "janaushadhi",
    name: "Pradhan Mantri Bhartiya Janaushadhi Pariyojana (PMBJP)",
    shortName: "Jan Aushadhi Generic Medicines",
    tagline: "High-quality generic medicines at 50% to 90% lower prices",
    badge: "Universal • All Indian Citizens",
    sponsor: "Department of Pharmaceuticals, Govt. of India",
    coverageLimit: "50% to 90% Direct Discount on 2,000+ Formulations",
    coverageAmountNum: 50000,
    cashless: false,
    color: "#005236",
    icon: "medication",
    whoItsFor: "All Indian citizens without any income, age, or documentation criteria. Walk into any of 10,000+ Kendras with a valid doctor prescription.",
    eligibilityOverview: "Open to 100% of Indian residents without restriction.",
    incomeCeilingAnnual: null,
    benefits: [
      "Over 2,047 generic formulations & 300 surgical consumables available",
      "WHO-GMP certified quality tested in NABL accredited labs",
      "Saves ₹5,000 to ₹25,000 per year on chronic therapies (diabetes, hypertension, cardiac)",
      "Available across every major district hospital compound"
    ],
    procedureSupport: {
      "cataract-surgery": "Post-op antibiotic & steroid eye drops (Moxifloxacin, Prednisolone) at ₹35 vs ₹180 branded",
      "knee-replacement": "Post-op blood thinners, analgesics, and calcium supplements at 75% discount",
      "normal-delivery": "Iron, folic acid, calcium, and post-natal antibiotics at ₹40 total kit",
      "hemodialysis": "EPO injections (4000 IU) at ₹380 vs ₹1,400 retail pharmacy",
      "mri-knee": "Not applicable (pharmaceutical only)",
      "angioplasty": "Dual antiplatelet (Aspirin + Clopidogrel) & Atorvastatin 40mg at ₹28/month vs ₹240",
      "lap-cholecystectomy": "Post-op analgesics and antiemetics at ₹65 total course"
    },
    howItReducesOOP: "Dramatically cuts ongoing out-of-pocket pharmacy expenditures which represent up to 60% of outpatient healthcare drain.",
    officialPortal: "https://janaushadhi.gov.in/",
    helpdesk: "Toll-Free: 1800 180 8080",
    matchingRules: {
      minAge: 0,
      universal: true
    }
  },
  {
    id: "mjpjay",
    name: "Mahatma Jyotirao Phule Jan Arogya Yojana (MJPJAY)",
    shortName: "MJPJAY (Maharashtra)",
    tagline: "Universal cashless secondary & tertiary care converged with PM-JAY in Maharashtra",
    badge: "Maharashtra • ₹5 Lakh Cover",
    sponsor: "Government of Maharashtra (State Health Assurance Society)",
    coverageLimit: "₹5,00,000 per family / year",
    coverageAmountNum: 500000,
    cashless: true,
    color: "#006194",
    icon: "health_and_safety",
    whoItsFor: "Resident families of Maharashtra under the integrated MJPJAY + AB PM-JAY framework.",
    eligibilityOverview: "Available to eligible Maharashtra residents holding valid ration cards / domicile identification under the converged scheme.",
    incomeCeilingAnnual: null,
    benefits: [
      "Cashless hospitalization across empanelled Maharashtra public and private hospitals",
      "Integrated with Ayushman Bharat PM-JAY up to ₹5 lakh per family/year",
      "Covers secondary and tertiary surgical and medical packages",
      "Arogyamitra help desks at empanelled hospitals"
    ],
    procedureSupport: {
      "cataract-surgery": "Covered cashless under ophthalmology packages at empanelled hospitals",
      "knee-replacement": "Covered under orthopaedic joint replacement packages (verify implant tier)",
      "angioplasty": "Covered under cardiology stenting packages"
    },
    howItReducesOOP: "Provides cashless package reimbursement up to ₹5 lakh/year for listed procedures at empanelled hospitals.",
    officialPortal: "https://mjpjay.maharashtra.gov.in",
    helpdesk: "Toll-Free: 155388 / 1800 233 2200",
    matchingRules: { states: ["Maharashtra"], residentUniversal: true }
  },
  {
    id: "cmchis",
    name: "Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS)",
    shortName: "CMCHIS (Tamil Nadu)",
    tagline: "Flagship cashless family health protection for Tamil Nadu",
    badge: "Tamil Nadu • ₹5 Lakh Cover",
    sponsor: "Government of Tamil Nadu (TNHSP)",
    coverageLimit: "₹5,00,000 per family / year",
    coverageAmountNum: 500000,
    cashless: true,
    color: "#006a61",
    icon: "verified_user",
    whoItsFor: "Eligible low-income and special-category families residing in Tamil Nadu.",
    eligibilityOverview: "Requires Tamil Nadu family card / CMCHIS card meeting state income guidelines (higher limits may apply for select high-end procedures).",
    incomeCeilingAnnual: 120000,
    benefits: [
      "Cashless treatment across empanelled government and private hospitals in Tamil Nadu",
      "Covers follow-up treatments and selected diagnostic tests",
      "Includes newborn and maternal care packages"
    ],
    procedureSupport: {
      "cataract-surgery": "Covered cashless at empanelled eye centres",
      "knee-replacement": "Covered under orthopaedic packages at empanelled hospitals",
      "hemodialysis": "Cashless dialysis sessions under nephrology packages"
    },
    howItReducesOOP: "Replaces hospital procedure fees with approved CMCHIS package rates for eligible cardholders.",
    officialPortal: "https://www.cmchistn.com",
    helpdesk: "Toll-Free: 1800 425 3993",
    matchingRules: { states: ["Tamil Nadu"], maxIncome: 120000 }
  },
  {
    id: "ntr-vaidya-seva",
    name: "Dr. NTR Vaidya Seva (Aarogyasri — Andhra Pradesh)",
    shortName: "NTR Vaidya Seva (AP)",
    tagline: "Expanded tertiary health coverage for Andhra Pradesh families",
    badge: "Andhra Pradesh • ₹25 Lakh Cover",
    sponsor: "Government of Andhra Pradesh",
    coverageLimit: "₹25,00,000 per family / year",
    coverageAmountNum: 2500000,
    cashless: true,
    color: "#006947",
    icon: "shield_with_heart",
    whoItsFor: "Eligible families residing in Andhra Pradesh with valid Rice Card / state health card.",
    eligibilityOverview: "Valid Andhra Pradesh health card meeting state household income eligibility.",
    incomeCeilingAnnual: 500000,
    benefits: [
      "Up to ₹25 lakh per family/year for listed medical and surgical procedures",
      "Cashless care across hybrid network of government and private hospitals",
      "Dedicated help desks at empanelled centres"
    ],
    procedureSupport: {
      "cataract-surgery": "Cashless package at empanelled hospitals",
      "knee-replacement": "Covered under orthopaedic packages",
      "angioplasty": "Cashless cardiac stenting packages"
    },
    howItReducesOOP: "Covers high-value tertiary surgeries up to ₹25 lakh/year cashless at empanelled hospitals.",
    officialPortal: "https://www.ntrvaidyaseva.ap.gov.in",
    helpdesk: "Toll-Free: 104",
    matchingRules: { states: ["Andhra Pradesh"], maxIncome: 500000 }
  },
  {
    id: "ab-ark",
    name: "Ayushman Bharat — Arogya Karnataka (AB-ArK)",
    shortName: "Arogya Karnataka (AB-ArK)",
    tagline: "State health assurance covering BPL (₹5L) and co-pay APL families",
    badge: "Karnataka • ₹5 Lakh (BPL)",
    sponsor: "Government of Karnataka (Suvarna Arogya Suraksha Trust)",
    coverageLimit: "₹5,00,000/yr (BPL) • 30% co-pay up to ₹1.5L (APL)",
    coverageAmountNum: 500000,
    cashless: true,
    color: "#006194",
    icon: "verified_user",
    whoItsFor: "All Karnataka residents — BPL/eligible families get full ₹5L cover; APL families get 30% of govt package rates up to ₹1.5L.",
    eligibilityOverview: "Requires Karnataka Ration Card (BPL/APL) or Aadhaar; referral flow typically begins at public health facilities.",
    incomeCeilingAnnual: null,
    benefits: [
      "Category A (BPL/eligible): up to ₹5 lakh/year cashless",
      "Category B (APL): 30% state contribution up to ₹1.5 lakh/year on govt package rates",
      "Covers listed secondary and tertiary treatments across empanelled hospitals"
    ],
    procedureSupport: {
      "cataract-surgery": "Covered under state ophthalmology referral package",
      "knee-replacement": "Covered per AB-ArK package rates upon referral",
      "hemodialysis": "Supported at empanelled dialysis centres"
    },
    howItReducesOOP: "Eliminates costs for BPL families and lowers govt package burden for APL households.",
    officialPortal: "https://arogya.karnataka.gov.in",
    helpdesk: "Toll-Free: 104",
    matchingRules: { states: ["Karnataka"], residentUniversal: true }
  },
  {
    id: "kasp",
    name: "Karunya Arogya Suraksha Padhathi (KASP)",
    shortName: "KASP (Kerala)",
    tagline: "Kerala's converged secondary & tertiary hospitalization cover",
    badge: "Kerala • ₹5 Lakh Cover",
    sponsor: "Government of Kerala (State Health Agency)",
    coverageLimit: "₹5,00,000 per family / year",
    coverageAmountNum: 500000,
    cashless: true,
    color: "#006a61",
    icon: "health_and_safety",
    whoItsFor: "Bottom 40% vulnerable families residing in Kerala identified under KASP / PM-JAY.",
    eligibilityOverview: "Verify beneficiary status via State Health Agency Kerala or official PM-JAY portal.",
    incomeCeilingAnnual: 250000,
    benefits: [
      "₹5 lakh/year cashless secondary and tertiary hospitalization",
      "Covers empanelled public and private hospitals across Kerala",
      "Additional senior/critical care extensions under state guidelines"
    ],
    procedureSupport: {
      "cataract-surgery": "Cashless at empanelled eye centres",
      "knee-replacement": "Covered per approved KASP/PM-JAY packages",
      "angioplasty": "Covered under cardiology interventional packages"
    },
    howItReducesOOP: "Eliminates hospitalization fees up to ₹5 lakh/year at empanelled centres.",
    officialPortal: "https://sha.kerala.gov.in",
    helpdesk: "Toll-Free: 1056 / 1800 425 3993",
    matchingRules: { states: ["Kerala"], maxIncome: 250000 }
  },
  {
    id: "swasthya-sathi",
    name: "Swasthya Sathi (West Bengal)",
    shortName: "Swasthya Sathi (WB)",
    tagline: "Cashless family health cover with no cap on family size",
    badge: "West Bengal • ₹5 Lakh Cover",
    sponsor: "Government of West Bengal",
    coverageLimit: "₹5,00,000 per family / year",
    coverageAmountNum: 500000,
    cashless: true,
    color: "#005236",
    icon: "family_restroom",
    whoItsFor: "Resident families of West Bengal without government-sponsored health coverage (no family size cap).",
    eligibilityOverview: "Smart card issued in the name of the eldest female family member; covers pre-existing conditions.",
    incomeCeilingAnnual: null,
    benefits: [
      "Up to ₹5 lakh/year cashless secondary & tertiary care",
      "No cap on family size; covers parents of both spouses",
      "Pre-existing conditions covered from day 1"
    ],
    procedureSupport: {
      "cataract-surgery": "Covered cashless at empanelled hospitals",
      "knee-replacement": "Covered under approved state package rates",
      "normal-delivery": "Covered under maternity packages"
    },
    howItReducesOOP: "Paperless smart-card admission at empanelled West Bengal hospitals.",
    officialPortal: "https://www.swasthyasathi.gov.in",
    helpdesk: "Toll-Free: 1800 345 5384",
    matchingRules: { states: ["West Bengal"], residentUniversal: true }
  },
  {
    id: "maa-yojana",
    name: "Mukhyamantri Ayushman Arogya (MAA) Yojana",
    shortName: "MAA Yojana (Rajasthan)",
    tagline: "High-ceiling cashless inpatient health assurance in Rajasthan",
    badge: "Rajasthan • ₹25 Lakh Cover",
    sponsor: "Government of Rajasthan",
    coverageLimit: "₹25,00,000 per family / year (+ ₹10L accident cover)",
    coverageAmountNum: 2500000,
    cashless: true,
    color: "#006947",
    icon: "verified_user",
    whoItsFor: "Eligible families registered in Rajasthan (NFSA, SECC, small farmers & paid-enrolled residents).",
    eligibilityOverview: "Verify Jan Aadhaar enrollment status on the official MAA Yojana portal.",
    incomeCeilingAnnual: null,
    benefits: [
      "Up to ₹25 lakh/year cashless IPD treatment",
      "Up to ₹10 lakh accidental insurance coverage",
      "Wide network of government and empanelled private hospitals in Rajasthan"
    ],
    procedureSupport: {
      "cataract-surgery": "Covered cashless at empanelled centres",
      "knee-replacement": "Covered per state surgical packages",
      "angioplasty": "Covered under cardiac care packages"
    },
    howItReducesOOP: "Provides high ₹25 lakh annual protection against catastrophic hospital bills.",
    officialPortal: "https://maayojana.rajasthan.gov.in",
    helpdesk: "Helpline: 181",
    matchingRules: { states: ["Rajasthan"], residentUniversal: true }
  },
  {
    id: "pmjay-ma",
    name: "PMJAY-MA (Mukhyamantri Amrutam Yojana — Gujarat)",
    shortName: "PMJAY-MA (Gujarat)",
    tagline: "Enhanced ₹10 lakh cashless health protection for Gujarat families",
    badge: "Gujarat • ₹10 Lakh Cover",
    sponsor: "Government of Gujarat",
    coverageLimit: "₹10,00,000 per family / year",
    coverageAmountNum: 1000000,
    cashless: true,
    color: "#006194",
    icon: "shield_with_heart",
    whoItsFor: "Eligible BPL, NFSA, and qualifying middle-income families residing in Gujarat.",
    eligibilityOverview: "Check eligibility via Gujarat PMJAY-MA card portal or Ayushman Mitra desk.",
    incomeCeilingAnnual: 400000,
    benefits: [
      "Merged PMJAY-MA cover enhanced up to ₹10 lakh per family/year",
      "Cashless tertiary & secondary care at empanelled hospitals",
      "Covers pre- and post-hospitalization packages per scheme rules"
    ],
    procedureSupport: {
      "cataract-surgery": "Cashless at empanelled eye centres",
      "knee-replacement": "Covered under orthopaedic surgical packages",
      "angioplasty": "Cashless cardiac stenting packages"
    },
    howItReducesOOP: "Doubles standard ₹5L cover to ₹10L/year for eligible Gujarat families.",
    officialPortal: "https://pmjay.gujarat.gov.in",
    helpdesk: "Toll-Free: 1800 233 1022",
    matchingRules: { states: ["Gujarat"], maxIncome: 400000 }
  }
];

if (typeof window !== 'undefined') {
  window.CareCostSchemes = governmentSchemes;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = governmentSchemes;
}
