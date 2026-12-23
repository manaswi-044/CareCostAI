// Comprehensive Indian healthcare treatment benchmarks
const treatments = [
  {
    id: "cataract-surgery",
    name: "Cataract Surgery (Phaco + Foldable IOL)",
    shortName: "Cataract Surgery",
    category: "Ophthalmology",
    description: "Phacoemulsification with Foldable Monofocal / Toric Intraocular Lens implantation under local anesthesia.",
    typicalStay: "Daycare (3-5 hours)",
    recoveryDays: "3 to 7 days",
    icon: "visibility",
    popular: true,
    costs: {
      govt: { min: 0, typical: 1500, max: 3500 },
      trust: { min: 8000, typical: 16000, max: 24000 },
      privateTier2: { min: 22000, typical: 32000, max: 42000 },
      privateTier1: { min: 38000, typical: 52000, max: 75000 }
    },
    breakdownPercents: {
      consultation: 0.05,
      diagnostics: 0.12,
      procedure: 0.52,
      medication: 0.11,
      facilityCharges: 0.14,
      followUp: 0.06
    },
    cghsRate: 14500,
    pmjayPackage: { code: "SU0401", coverageAmount: 20000, label: "PM-JAY Empanelled Daycare" },
    aarogyasriPackage: { code: "OPH-CAT-01", coverageAmount: 18000, label: "Telangana Aarogyasri" },
    carePath: [
      { step: 1, title: "Initial Vision & Slit-lamp Consult", duration: "Day 0", cost: 800, support: "OPD consultation cover", facility: "Eye Clinic / OPD" },
      { step: 2, title: "Biometry & Pre-op A-Scan", duration: "Day 2", cost: 2400, support: "Diagnostic allowance", facility: "Diagnostic Lab" },
      { step: 3, title: "Phacoemulsification & IOL OT", duration: "Day 7", cost: 28000, support: "PM-JAY / Cashless TPA", facility: "NABH Surgical Daycare" },
      { step: 4, title: "Day 1 Post-op Pressure Check", duration: "Day 8", cost: 0, support: "Included in package", facility: "Eye Clinic" },
      { step: 5, title: "Post-op Eye Drops & Recovery", duration: "Weeks 1-3", cost: 1400, support: "Pharmacy discount", facility: "Home Care" },
      { step: 6, title: "Week 4 Final Refraction & Glasses", duration: "Day 28", cost: 1200, support: "Follow-up benefit", facility: "Optical Centre" }
    ]
  },
  {
    id: "knee-replacement",
    name: "Total Knee Replacement (Unilateral)",
    shortName: "Knee Replacement",
    category: "Orthopaedics",
    description: "Minimally invasive total knee arthroplasty with high-flexion titanium/cobalt chrome implant and computer navigation.",
    typicalStay: "3 to 4 days Inpatient",
    recoveryDays: "4 to 6 weeks",
    icon: "orthopedics",
    popular: true,
    costs: {
      govt: { min: 25000, typical: 45000, max: 70000 },
      trust: { min: 95000, typical: 140000, max: 180000 },
      privateTier2: { min: 160000, typical: 210000, max: 260000 },
      privateTier1: { min: 240000, typical: 320000, max: 420000 }
    },
    breakdownPercents: {
      consultation: 0.03,
      diagnostics: 0.10,
      procedure: 0.55,
      medication: 0.08,
      facilityCharges: 0.18,
      followUp: 0.06
    },
    cghsRate: 110000,
    pmjayPackage: { code: "OR0201", coverageAmount: 130000, label: "PM-JAY Joint Replacement Package" },
    aarogyasriPackage: { code: "ORT-TKR-01", coverageAmount: 125000, label: "Aarogyasri Ortho Grid" },
    carePath: [
      { step: 1, title: "Orthopaedic Specialist Evaluation", duration: "Day 0", cost: 1200, support: "Specialist consultation", facility: "Super-Specialty OPD" },
      { step: 2, title: "Weight-bearing X-Rays & Cardiac Clearance", duration: "Day 3", cost: 5800, support: "Pre-op testing coverage", facility: "NABH Radiology" },
      { step: 3, title: "Surgical Arthroplasty + Prosthesis", duration: "Day 7", cost: 195000, support: "Full Cashless TPA / NPPA capped", facility: "Tertiary Inpatient OT" },
      { step: 4, title: "Inpatient Physiotherapy & Mobilization", duration: "Days 8-10", cost: 14000, support: "Inpatient hospital stay", facility: "Ward / Physio Unit" },
      { step: 5, title: "Home Physiotherapy & Walker Assistance", duration: "Weeks 2-6", cost: 12000, support: "Rehab add-on", facility: "Home Rehab" },
      { step: 6, title: "Week 6 Suture Check & ROM Assessment", duration: "Day 42", cost: 1500, support: "Post-op review", facility: "Ortho Clinic" }
    ]
  },
  {
    id: "normal-delivery",
    name: "Normal Vaginal Delivery (Maternity)",
    shortName: "Normal Delivery",
    category: "Obstetrics & Gynecology",
    description: "Spontaneous vaginal delivery with fetal heart monitoring, epidural option, paediatrician newborn check, and post-natal care.",
    typicalStay: "1 to 2 days Inpatient",
    recoveryDays: "1 to 2 weeks",
    icon: "pregnant_woman",
    popular: true,
    costs: {
      govt: { min: 0, typical: 0, max: 2000 },
      trust: { min: 18000, typical: 28000, max: 38000 },
      privateTier2: { min: 42000, typical: 60000, max: 78000 },
      privateTier1: { min: 75000, typical: 105000, max: 145000 }
    },
    breakdownPercents: {
      consultation: 0.08,
      diagnostics: 0.12,
      procedure: 0.40,
      medication: 0.10,
      facilityCharges: 0.22,
      followUp: 0.08
    },
    cghsRate: 22000,
    pmjayPackage: { code: "OB0101", coverageAmount: 9000, label: "Janani Shishu Suraksha Karyakram (JSSK)" },
    aarogyasriPackage: { code: "OBS-NVD-01", coverageAmount: 14000, label: "KCR Kit / Aarogyasri Mother Care" },
    carePath: [
      { step: 1, title: "Third Trimester Obstetric Review", duration: "Week 36", cost: 900, support: "Maternity OPD", facility: "Maternity Clinic" },
      { step: 2, title: "Growth Scan & Doppler Ultrasound", duration: "Week 37", cost: 3200, support: "Ultrasound diagnostic", facility: "Diagnostic Imaging" },
      { step: 3, title: "Labor Suite Admission & Delivery", duration: "Day of Birth", cost: 48000, support: "Cashless Maternity Cover", facility: "NABH Birthing Centre" },
      { step: 4, title: "Newborn APGAR & First Immunization", duration: "Day 1", cost: 4500, support: "Newborn baby cover", facility: "Neonatal Care" },
      { step: 5, title: "Postpartum Lactation Support", duration: "Weeks 1-2", cost: 1800, support: "Maternal counselling", facility: "Home / Clinic" },
      { step: 6, title: "6-Week Maternal Wellness Check", duration: "Day 42", cost: 800, support: "Follow-up", facility: "OB/GYN OPD" }
    ]
  },
  {
    id: "hemodialysis",
    name: "Maintenance Hemodialysis (Per Month, 8-12 Sessions)",
    shortName: "Dialysis",
    category: "Nephrology",
    description: "Regular high-flux bicarbonate hemodialysis sessions including dialyzer, blood tubing, and dialysate consumables.",
    typicalStay: "Daycare (4 hours/session)",
    recoveryDays: "Same day",
    icon: "water_drop",
    popular: true,
    costs: {
      govt: { min: 0, typical: 0, max: 1000 },
      trust: { min: 9000, typical: 14000, max: 18000 },
      privateTier2: { min: 18000, typical: 26000, max: 34000 },
      privateTier1: { min: 32000, typical: 48000, max: 65000 }
    },
    breakdownPercents: {
      consultation: 0.08,
      diagnostics: 0.15,
      procedure: 0.50,
      medication: 0.15,
      facilityCharges: 0.08,
      followUp: 0.04
    },
    cghsRate: 1550,
    pmjayPackage: { code: "NP0101", coverageAmount: 2200, label: "PM National Dialysis Programme" },
    aarogyasriPackage: { code: "NEP-DIA-01", coverageAmount: 1800, label: "Telangana Free Dialysis Network" },
    carePath: [
      { step: 1, title: "Nephrologist Monthly Assessment", duration: "Month Start", cost: 1000, support: "Consultation benefit", facility: "Nephrology OPD" },
      { step: 2, title: "Serum Electrolytes, Urea & Creatinine", duration: "Bi-weekly", cost: 1800, support: "Diagnostic bundle", facility: "Biochemistry Lab" },
      { step: 3, title: "High-Flux Hemodialysis Sessions", duration: "8-12x / month", cost: 24000, support: "100% Free under PM-NDP", facility: "Dialysis Centre" },
      { step: 4, title: "Erythropoietin (EPO) & Iron Injections", duration: "Post-dialysis", cost: 4200, support: "Subsidized generic", facility: "Daycare Pharmacy" },
      { step: 5, title: "AV Fistula Patency & Doppler", duration: "Quarterly", cost: 2200, support: "Vascular review", facility: "Vascular Lab" },
      { step: 6, title: "Nutritional & Fluid Guidance", duration: "Continuous", cost: 500, support: "Dietetic consult", facility: "Dietary Clinic" }
    ]
  },
  {
    id: "mri-knee",
    name: "MRI Knee Joint (1.5T / 3.0T High Resolution)",
    shortName: "MRI Knee",
    category: "Radiology",
    description: "Non-invasive magnetic resonance imaging of knee joint ligaments (ACL/PCL), meniscus, and articular cartilage.",
    typicalStay: "Outpatient (45 minutes)",
    recoveryDays: "Immediate",
    icon: "radiology",
    popular: true,
    costs: {
      govt: { min: 800, typical: 1500, max: 2500 },
      trust: { min: 2800, typical: 4200, max: 5500 },
      privateTier2: { min: 4500, typical: 6500, max: 8500 },
      privateTier1: { min: 7500, typical: 10500, max: 14000 }
    },
    breakdownPercents: {
      consultation: 0.10,
      diagnostics: 0.75,
      procedure: 0.00,
      medication: 0.05,
      facilityCharges: 0.10,
      followUp: 0.00
    },
    cghsRate: 3500,
    pmjayPackage: { code: "DX0301", coverageAmount: 4000, label: "Empanelled Diagnostic Referral" },
    aarogyasriPackage: { code: "RAD-MRI-01", coverageAmount: 3800, label: "Govt Diagnostic Voucher" },
    carePath: [
      { step: 1, title: "Clinical Referral & Ortho Examination", duration: "Day 0", cost: 800, support: "OPD consult", facility: "Ortho Clinic" },
      { step: 2, title: "Pre-scan Metal & Pacemaker Screening", duration: "Day of Scan", cost: 0, support: "Standard safety protocol", facility: "Radiology Center" },
      { step: 3, title: "3.0T MRI Sequence Acquisition", duration: "45 mins", cost: 6500, support: "Cashless Diagnostic / Scheme", facility: "Diagnostic Center" },
      { step: 4, title: "Senior Musculoskeletal Radiologist Report", duration: "Within 24 hrs", cost: 0, support: "Included in scan fee", facility: "Digital Portal" },
      { step: 5, title: "Review with Treating Specialist", duration: "Day 2", cost: 800, support: "Report consult", facility: "Specialist Clinic" }
    ]
  },
  {
    id: "angioplasty",
    name: "Coronary Angioplasty (PTCA with Drug-Eluting Stent)",
    shortName: "Angioplasty",
    category: "Cardiology",
    description: "Percutaneous transluminal coronary angioplasty with radial artery access and US-FDA approved drug-eluting stent (DES).",
    typicalStay: "2 to 3 days Inpatient",
    recoveryDays: "1 to 2 weeks",
    icon: "cardiology",
    popular: false,
    costs: {
      govt: { min: 35000, typical: 60000, max: 90000 },
      trust: { min: 110000, typical: 165000, max: 220000 },
      privateTier2: { min: 175000, typical: 240000, max: 310000 },
      privateTier1: { min: 280000, typical: 380000, max: 520000 }
    },
    breakdownPercents: {
      consultation: 0.04,
      diagnostics: 0.14,
      procedure: 0.52,
      medication: 0.12,
      facilityCharges: 0.14,
      followUp: 0.04
    },
    cghsRate: 98000,
    pmjayPackage: { code: "CA0101", coverageAmount: 115000, label: "PM-JAY Cardiac Stenting" },
    aarogyasriPackage: { code: "CAR-PTCA-01", coverageAmount: 110000, label: "Telangana Aarogyasri Cardiac" },
    carePath: [
      { step: 1, title: "Emergency / Elective Cardiac Triage", duration: "Day 0", cost: 1500, support: "Cardiac emergency triage", facility: "Cardiac Emergency" },
      { step: 2, title: "Coronary Angiography (CAG)", duration: "Day 1", cost: 18000, support: "Diagnostic pre-auth", facility: "Cath Lab" },
      { step: 3, title: "PTCA + Drug Eluting Stent Placement", duration: "Day 1", cost: 185000, support: "NPPA price capped / TPA", facility: "Advanced Cath Lab" },
      { step: 4, title: "24-Hour Cardiac ICU Monitoring", duration: "Day 1-2", cost: 32000, support: "ICU cashless room coverage", facility: "Coronary Care Unit" },
      { step: 5, title: "Dual Antiplatelet Therapy (DAPT)", duration: "Month 1", cost: 3200, support: "Generic Jan Aushadhi", facility: "Hospital Pharmacy" },
      { step: 6, title: "Cardiac Rehab & Treadmill Test", duration: "Day 30", cost: 2500, support: "Follow-up", facility: "Cardiac Rehab" }
    ]
  },
  {
    id: "laparoscopic-cholecystectomy",
    name: "Laparoscopic Gallbladder Removal (Cholecystectomy)",
    shortName: "Gallbladder Surgery",
    category: "General Surgery",
    description: "Keyhole minimally invasive surgical removal of gallbladder with gallstones under general anesthesia.",
    typicalStay: "1 to 2 days Inpatient",
    recoveryDays: "1 week",
    icon: "healing",
    popular: false,
    costs: {
      govt: { min: 5000, typical: 12000, max: 20000 },
      trust: { min: 35000, typical: 55000, max: 75000 },
      privateTier2: { min: 65000, typical: 95000, max: 130000 },
      privateTier1: { min: 110000, typical: 155000, max: 210000 }
    },
    breakdownPercents: {
      consultation: 0.05,
      diagnostics: 0.12,
      procedure: 0.50,
      medication: 0.10,
      facilityCharges: 0.18,
      followUp: 0.05
    },
    cghsRate: 36000,
    pmjayPackage: { code: "GS0101", coverageAmount: 42000, label: "PM-JAY Laparoscopic Package" },
    aarogyasriPackage: { code: "GEN-LAP-01", coverageAmount: 40000, label: "Aarogyasri General Surgery" },
    carePath: [
      { step: 1, title: "General Surgeon Consultation", duration: "Day 0", cost: 800, support: "Surgical OPD", facility: "Surgical OPD" },
      { step: 2, title: "Whole Abdomen USG & LFT Profile", duration: "Day 2", cost: 3400, support: "Lab coverage", facility: "Ultrasound & Path Lab" },
      { step: 3, title: "4-Port Laparoscopic Cholecystectomy", duration: "Day 5", cost: 68000, support: "Cashless Daycare / Inpatient", facility: "NABH Surgical OT" },
      { step: 4, title: "Same-Day Oral Fluids & Ambulation", duration: "Day 5 PM", cost: 0, support: "Post-op nursing care", facility: "Surgical Recovery" },
      { step: 5, title: "Post-op Antibiotics & Diet Adaptation", duration: "Days 6-12", cost: 1600, support: "Prescription benefit", facility: "Home Care" },
      { step: 6, title: "Stitch Removal & Pathology Biopsy", duration: "Day 10", cost: 900, support: "Follow-up", facility: "Surgical Clinic" }
    ]
  },
  {
    id: "c-section-delivery",
    name: "Caesarean Section Delivery (LSCS)",
    shortName: "C-Section Delivery",
    category: "Obstetrics & Gynecology",
    description: "Lower-segment caesarean section with spinal anesthesia, obstetric team, newborn check, and 3–4 day inpatient recovery.",
    typicalStay: "3 to 4 days Inpatient",
    recoveryDays: "4 to 6 weeks",
    icon: "pregnant_woman",
    popular: true,
    costs: {
      govt: { min: 0, typical: 1500, max: 4000 },
      trust: { min: 32000, typical: 48000, max: 65000 },
      privateTier2: { min: 65000, typical: 92000, max: 125000 },
      privateTier1: { min: 115000, typical: 165000, max: 230000 }
    },
    breakdownPercents: { consultation: 0.06, diagnostics: 0.10, procedure: 0.44, medication: 0.12, facilityCharges: 0.22, followUp: 0.06 },
    cghsRate: 35000,
    pmjayPackage: { code: "OB-REF", coverageAmount: 15000, label: "Indicative PM-JAY / JSSK Reference" },
    aarogyasriPackage: { code: "OBS-REF", coverageAmount: 20000, label: "Indicative State Maternal Reference" },
    carePath: [
      { step: 1, title: "Pre-Op Obstetric Review & Anesthesia Check", duration: "Day 0", cost: 1200, support: "Maternity OPD", facility: "OB/GYN Clinic" },
      { step: 2, title: "Growth Scan & Pre-Op Blood Panel", duration: "Day 2", cost: 3800, support: "Diagnostic cover", facility: "Imaging & Path Lab" },
      { step: 3, title: "LSCS Surgery & 3-Day Hospital Stay", duration: "Days 3-6", cost: 80000, support: "Cashless Maternity / Govt Scheme", facility: "NABH Maternity OT" },
      { step: 4, title: "Newborn Monitoring & First Vaccines", duration: "Days 3-5", cost: 6000, support: "Newborn benefit", facility: "NICU / Nursery" },
      { step: 5, title: "Post-Op Wound Check & Medicines", duration: "Day 12", cost: 1800, support: "Jan Aushadhi generics", facility: "OB/GYN Clinic" }
    ]
  },
  {
    id: "appendectomy",
    name: "Laparoscopic Appendectomy (Appendix Removal)",
    shortName: "Appendectomy",
    category: "General Surgery",
    description: "Minimally invasive keyhole surgical removal of an inflamed appendix under general anesthesia.",
    typicalStay: "1 to 2 days Inpatient",
    recoveryDays: "1 to 2 weeks",
    icon: "healing",
    popular: false,
    costs: {
      govt: { min: 0, typical: 3000, max: 8000 },
      trust: { min: 28000, typical: 42000, max: 58000 },
      privateTier2: { min: 52000, typical: 74000, max: 98000 },
      privateTier1: { min: 88000, typical: 125000, max: 175000 }
    },
    breakdownPercents: { consultation: 0.05, diagnostics: 0.13, procedure: 0.50, medication: 0.10, facilityCharges: 0.17, followUp: 0.05 },
    cghsRate: 30000,
    pmjayPackage: { code: "GS-APP-REF", coverageAmount: 25000, label: "Indicative PM-JAY Reference" },
    aarogyasriPackage: { code: "GEN-APP-REF", coverageAmount: 28000, label: "Indicative State Surgery Reference" },
    carePath: [
      { step: 1, title: "Emergency / Surgical Consult", duration: "Day 0", cost: 1000, support: "OPD / Emergency triage", facility: "Surgical Dept" },
      { step: 2, title: "Abdomen USG / CT & Blood Work", duration: "Day 0", cost: 4500, support: "Pre-op diagnostics", facility: "Diagnostic Lab" },
      { step: 3, title: "Laparoscopic Appendectomy + Stay", duration: "Days 1-2", cost: 62000, support: "Cashless TPA / Govt Scheme", facility: "Surgical OT" },
      { step: 4, title: "Post-Op Suture Review & Biopsy", duration: "Day 10", cost: 1200, support: "Follow-up benefit", facility: "Surgical Clinic" }
    ]
  },
  {
    id: "hernia-repair",
    name: "Laparoscopic Hernia Repair (with Mesh)",
    shortName: "Hernia Repair",
    category: "General Surgery",
    description: "Minimally invasive inguinal or umbilical hernia repair using biocompatible synthetic mesh reinforcement.",
    typicalStay: "1 to 2 days Inpatient",
    recoveryDays: "2 weeks",
    icon: "healing",
    popular: false,
    costs: {
      govt: { min: 0, typical: 4500, max: 12000 },
      trust: { min: 32000, typical: 48000, max: 66000 },
      privateTier2: { min: 58000, typical: 82000, max: 112000 },
      privateTier1: { min: 98000, typical: 140000, max: 195000 }
    },
    breakdownPercents: { consultation: 0.05, diagnostics: 0.10, procedure: 0.54, medication: 0.09, facilityCharges: 0.17, followUp: 0.05 },
    cghsRate: 34000,
    pmjayPackage: { code: "GS-HER-REF", coverageAmount: 30000, label: "Indicative PM-JAY Reference" },
    aarogyasriPackage: { code: "GEN-HER-REF", coverageAmount: 32000, label: "Indicative State Surgery Reference" },
    carePath: [
      { step: 1, title: "General Surgeon Evaluation", duration: "Day 0", cost: 800, support: "OPD consult", facility: "Surgical OPD" },
      { step: 2, title: "Ultrasound & Pre-Anesthesia Labs", duration: "Day 2", cost: 3500, support: "Pre-op tests", facility: "Diagnostic Centre" },
      { step: 3, title: "Laparoscopic Mesh Repair OT + Stay", duration: "Days 4-5", cost: 72000, support: "Cashless TPA / Govt Scheme", facility: "Surgical OT" },
      { step: 4, title: "Post-Op Wound Check", duration: "Day 14", cost: 900, support: "Follow-up", facility: "Surgical Clinic" }
    ]
  },
  {
    id: "coronary-angiography",
    name: "Coronary Angiography (Diagnostic CAG)",
    shortName: "Angiography (CAG)",
    category: "Cardiology",
    description: "Diagnostic dye imaging of coronary arteries via radial or femoral catheter to assess blockages before treatment decisions.",
    typicalStay: "Daycare / 1 day",
    recoveryDays: "1 to 2 days",
    icon: "cardiology",
    popular: true,
    costs: {
      govt: { min: 0, typical: 3500, max: 8000 },
      trust: { min: 9000, typical: 14000, max: 20000 },
      privateTier2: { min: 15000, typical: 22000, max: 32000 },
      privateTier1: { min: 25000, typical: 38000, max: 55000 }
    },
    breakdownPercents: { consultation: 0.08, diagnostics: 0.22, procedure: 0.45, medication: 0.10, facilityCharges: 0.10, followUp: 0.05 },
    cghsRate: 12000,
    pmjayPackage: { code: "CA-CAG-REF", coverageAmount: 15000, label: "Indicative PM-JAY Reference" },
    aarogyasriPackage: { code: "CAR-CAG-REF", coverageAmount: 16000, label: "Indicative State Cardiac Reference" },
    carePath: [
      { step: 1, title: "Cardiologist Consult & ECG/Echo", duration: "Day 0", cost: 2200, support: "Cardiac OPD", facility: "Cardiology Clinic" },
      { step: 2, title: "Renal Function & Blood Screening", duration: "Day 1", cost: 1600, support: "Lab cover", facility: "Pathology Lab" },
      { step: 3, title: "Cath Lab Angiography (CAG)", duration: "Day 2", cost: 17000, support: "Cashless TPA / Govt Scheme", facility: "Cath Lab" },
      { step: 4, title: "Report Review & Next-Step Plan", duration: "Day 3", cost: 1000, support: "Follow-up", facility: "Cardiology Clinic" }
    ]
  },
  {
    id: "kidney-stone-ursl",
    name: "Kidney Stone Laser Removal (URSL / RIRS)",
    shortName: "Kidney Stone Laser",
    category: "Urology",
    description: "Endoscopic laser fragmentation and removal of ureteric or renal stones without open incision.",
    typicalStay: "1 day Inpatient / Daycare",
    recoveryDays: "3 to 7 days",
    icon: "water_drop",
    popular: true,
    costs: {
      govt: { min: 0, typical: 3500, max: 9000 },
      trust: { min: 28000, typical: 42000, max: 58000 },
      privateTier2: { min: 48000, typical: 68000, max: 95000 },
      privateTier1: { min: 82000, typical: 120000, max: 165000 }
    },
    breakdownPercents: { consultation: 0.05, diagnostics: 0.14, procedure: 0.50, medication: 0.10, facilityCharges: 0.15, followUp: 0.06 },
    cghsRate: 28000,
    pmjayPackage: { code: "UR-LIT-REF", coverageAmount: 30000, label: "Indicative PM-JAY Reference" },
    aarogyasriPackage: { code: "URO-REF", coverageAmount: 32000, label: "Indicative State Urology Reference" },
    carePath: [
      { step: 1, title: "Urologist Consultation", duration: "Day 0", cost: 900, support: "OPD consult", facility: "Urology Clinic" },
      { step: 2, title: "CT KUB / Ultrasound & Urine Culture", duration: "Day 1", cost: 5200, support: "Diagnostic cover", facility: "Radiology & Lab" },
      { step: 3, title: "Laser Lithotripsy + DJ Stent", duration: "Day 3", cost: 58000, support: "Cashless TPA / Govt Scheme", facility: "Urology OT" },
      { step: 4, title: "DJ Stent Removal Follow-Up", duration: "Week 3", cost: 4500, support: "Minor daycare", facility: "Urology Clinic" }
    ]
  },
  {
    id: "ct-scan-chest",
    name: "CT Scan (HRCT Chest / Brain)",
    shortName: "CT Scan",
    category: "Radiology",
    description: "High-resolution computed tomography scan for chest/lung evaluation or cranial diagnostic imaging.",
    typicalStay: "Outpatient (20 mins)",
    recoveryDays: "Immediate",
    icon: "radiology",
    popular: true,
    costs: {
      govt: { min: 300, typical: 900, max: 1800 },
      trust: { min: 1800, typical: 2800, max: 4000 },
      privateTier2: { min: 3200, typical: 4800, max: 6800 },
      privateTier1: { min: 5500, typical: 7800, max: 11000 }
    },
    breakdownPercents: { consultation: 0.12, diagnostics: 0.72, procedure: 0.00, medication: 0.04, facilityCharges: 0.12, followUp: 0.00 },
    cghsRate: 2400,
    pmjayPackage: { code: "DX-CT-REF", coverageAmount: 3000, label: "Indicative Diagnostic Voucher" },
    aarogyasriPackage: { code: "RAD-CT-REF", coverageAmount: 2800, label: "Indicative State Diagnostic Ref" },
    carePath: [
      { step: 1, title: "Doctor Referral & Scan Booking", duration: "Day 0", cost: 600, support: "OPD consult", facility: "Clinic / OPD" },
      { step: 2, title: "HRCT Acquisition & Digital Report", duration: "Day 0", cost: 4200, support: "Diagnostic scheme / cash", facility: "CT Imaging Centre" }
    ]
  },
  {
    id: "mri-brain",
    name: "MRI Brain (1.5T / 3.0T Non-Contrast)",
    shortName: "MRI Brain",
    category: "Radiology",
    description: "Detailed magnetic resonance imaging of brain parenchyma, blood vessels, and soft tissues without radiation.",
    typicalStay: "Outpatient (45 mins)",
    recoveryDays: "Immediate",
    icon: "radiology",
    popular: false,
    costs: {
      govt: { min: 800, typical: 1600, max: 2800 },
      trust: { min: 3000, typical: 4500, max: 6000 },
      privateTier2: { min: 5200, typical: 7200, max: 9500 },
      privateTier1: { min: 8500, typical: 12000, max: 16000 }
    },
    breakdownPercents: { consultation: 0.10, diagnostics: 0.76, procedure: 0.00, medication: 0.04, facilityCharges: 0.10, followUp: 0.00 },
    cghsRate: 3800,
    pmjayPackage: { code: "DX-MRI-REF", coverageAmount: 4500, label: "Indicative Diagnostic Referral" },
    aarogyasriPackage: { code: "RAD-MRB-REF", coverageAmount: 4000, label: "Indicative State Diagnostic Ref" },
    carePath: [
      { step: 1, title: "Neurologist / Physician Referral", duration: "Day 0", cost: 800, support: "OPD consult", facility: "Neuro / General OPD" },
      { step: 2, title: "MRI Brain Scan & Radiologist Report", duration: "Day 1", cost: 6800, support: "Scheme / Diagnostic", facility: "MRI Centre" }
    ]
  },
  {
    id: "hip-replacement",
    name: "Total Hip Replacement (Unilateral)",
    shortName: "Hip Replacement",
    category: "Orthopaedics",
    description: "Surgical replacement of damaged hip joint with prosthetic cup and femoral stem implant plus inpatient physiotherapy.",
    typicalStay: "4 to 5 days Inpatient",
    recoveryDays: "6 to 8 weeks",
    icon: "orthopedics",
    popular: false,
    costs: {
      govt: { min: 25000, typical: 48000, max: 75000 },
      trust: { min: 110000, typical: 160000, max: 210000 },
      privateTier2: { min: 185000, typical: 245000, max: 310000 },
      privateTier1: { min: 280000, typical: 375000, max: 490000 }
    },
    breakdownPercents: { consultation: 0.03, diagnostics: 0.09, procedure: 0.56, medication: 0.08, facilityCharges: 0.18, followUp: 0.06 },
    cghsRate: 125000,
    pmjayPackage: { code: "OR-HIP-REF", coverageAmount: 135000, label: "Indicative PM-JAY Reference" },
    aarogyasriPackage: { code: "ORT-HIP-REF", coverageAmount: 130000, label: "Indicative State Ortho Ref" },
    carePath: [
      { step: 1, title: "Orthopaedic Assessment & X-Rays", duration: "Day 0", cost: 2500, support: "OPD consult", facility: "Ortho Clinic" },
      { step: 2, title: "Pre-Op Cardiac & Lab Clearance", duration: "Day 3", cost: 5500, support: "Pre-op tests", facility: "Radiology / Lab" },
      { step: 3, title: "Hip Arthroplasty + Implant + Stay", duration: "Days 6-10", cost: 215000, support: "Cashless TPA / Govt Scheme", facility: "Tertiary OT" },
      { step: 4, title: "Assisted Physiotherapy & Rehab", duration: "Weeks 2-6", cost: 14000, support: "Rehab care", facility: "Home / Physio Clinic" },
      { step: 5, title: "6-Week X-Ray & Mobility Check", duration: "Day 42", cost: 1800, support: "Follow-up", facility: "Ortho Clinic" }
    ]
  },
  {
    id: "root-canal-crown",
    name: "Dental Root Canal Treatment (RCT + Crown)",
    shortName: "Root Canal (RCT)",
    category: "Dental",
    description: "Endodontic cleaning, filling, and protective ceramic/PFM crown placement for an infected or decayed tooth.",
    typicalStay: "Outpatient (2–3 visits)",
    recoveryDays: "1 to 2 days",
    icon: "dentistry",
    popular: true,
    costs: {
      govt: { min: 150, typical: 800, max: 2000 },
      trust: { min: 2500, typical: 4200, max: 6500 },
      privateTier2: { min: 5500, typical: 8500, max: 13000 },
      privateTier1: { min: 10000, typical: 15000, max: 24000 }
    },
    breakdownPercents: { consultation: 0.08, diagnostics: 0.08, procedure: 0.64, medication: 0.06, facilityCharges: 0.08, followUp: 0.06 },
    cghsRate: 3500,
    pmjayPackage: { code: "DN-RCT-REF", coverageAmount: 3000, label: "Limited Dental Cover (Verify)" },
    aarogyasriPackage: { code: "DEN-REF", coverageAmount: 3000, label: "Limited State Dental Ref" },
    carePath: [
      { step: 1, title: "Dental Exam & X-Ray (RVG)", duration: "Day 0", cost: 600, support: "Usually OPD self-pay", facility: "Dental Clinic" },
      { step: 2, title: "Root Canal Cleaning & Obturation", duration: "Day 2", cost: 4200, support: "Self-pay / OPD rider", facility: "Dental Clinic" },
      { step: 3, title: "Crown Fitting & Bite Check", duration: "Day 7", cost: 3800, support: "Crown material varies", facility: "Dental Clinic" }
    ]
  },
  {
    id: "hysterectomy",
    name: "Laparoscopic Hysterectomy (TLH)",
    shortName: "Hysterectomy",
    category: "Obstetrics & Gynecology",
    description: "Minimally invasive keyhole removal of uterus performed for fibroids, heavy bleeding, or other gynaecological indications.",
    typicalStay: "2 to 3 days Inpatient",
    recoveryDays: "3 to 4 weeks",
    icon: "medical_services",
    popular: false,
    costs: {
      govt: { min: 0, typical: 4500, max: 12000 },
      trust: { min: 40000, typical: 58000, max: 78000 },
      privateTier2: { min: 72000, typical: 105000, max: 145000 },
      privateTier1: { min: 125000, typical: 175000, max: 245000 }
    },
    breakdownPercents: { consultation: 0.05, diagnostics: 0.12, procedure: 0.50, medication: 0.10, facilityCharges: 0.18, followUp: 0.05 },
    cghsRate: 48000,
    pmjayPackage: { code: "OB-HYS-REF", coverageAmount: 45000, label: "Indicative PM-JAY Reference" },
    aarogyasriPackage: { code: "GYN-HYS-REF", coverageAmount: 48000, label: "Indicative State Gyn Ref" },
    carePath: [
      { step: 1, title: "Gynaecologist Evaluation & Pelvic USG", duration: "Day 0", cost: 2200, support: "OPD consult", facility: "Gynaecology Clinic" },
      { step: 2, title: "Pre-Op Fitness & Biopsy Workup", duration: "Day 3", cost: 5200, support: "Diagnostics cover", facility: "Pathology Lab" },
      { step: 3, title: "Laparoscopic Hysterectomy + Stay", duration: "Days 6-8", cost: 88000, support: "Cashless TPA / Govt Scheme", facility: "NABH Surgical OT" },
      { step: 4, title: "2-Week Recovery & Biopsy Review", duration: "Day 20", cost: 1200, support: "Follow-up", facility: "Gynaecology Clinic" }
    ]
  },
  {
    id: "chemotherapy-cycle",
    name: "Daycare Chemotherapy Cycle (Standard Regimen)",
    shortName: "Chemo Cycle",
    category: "Oncology",
    description: "Per-cycle outpatient/daycare intravenous chemotherapy infusion (indicative average; actual cost varies heavily by drug protocol).",
    typicalStay: "Daycare (4–6 hours/cycle)",
    recoveryDays: "Varies by regimen",
    icon: "medication",
    popular: false,
    costs: {
      govt: { min: 0, typical: 3500, max: 12000 },
      trust: { min: 8000, typical: 18000, max: 35000 },
      privateTier2: { min: 15000, typical: 32000, max: 65000 },
      privateTier1: { min: 28000, typical: 55000, max: 110000 }
    },
    breakdownPercents: { consultation: 0.08, diagnostics: 0.14, procedure: 0.18, medication: 0.48, facilityCharges: 0.08, followUp: 0.04 },
    cghsRate: 18000,
    pmjayPackage: { code: "ON-CHM-REF", coverageAmount: 25000, label: "Indicative Oncology Ref (by protocol)" },
    aarogyasriPackage: { code: "ONC-REF", coverageAmount: 28000, label: "Indicative State Oncology Ref" },
    carePath: [
      { step: 1, title: "Oncologist Consult & Protocol Plan", duration: "Day 0", cost: 1500, support: "Oncology OPD", facility: "Oncology Centre" },
      { step: 2, title: "Pre-Cycle CBC & Organ Function Labs", duration: "Day 1", cost: 1800, support: "Diagnostic cover", facility: "Pathology Lab" },
      { step: 3, title: "Daycare Infusion & Anti-Nausea Support", duration: "Day 2", cost: 26000, support: "Cashless TPA / Govt Scheme", facility: "Daycare Chemo Unit" },
      { step: 4, title: "Post-Cycle Check & Supportive Meds", duration: "Day 10", cost: 1800, support: "Jan Aushadhi / generic", facility: "Oncology Clinic" }
    ]
  }
];

if (typeof window !== 'undefined') {
  window.CareCostTreatments = treatments;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = treatments;
}
