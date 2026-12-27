'use strict';

const dataService = require('./dataService');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
  'gemini-flash-lite-latest'
];
const MAX_TOOL_ROUNDS = 5;

function getCandidateModels() {
  const list = [DEFAULT_MODEL].concat(FALLBACK_MODELS);
  return list.filter(function (m, i) { return m && list.indexOf(m) === i; });
}

function isRetryableModelError(err) {
  const msg = String((err && err.message) || '');
  const code = Number((err && (err.status || err.statusCode)) || 0);
  return (
    code === 404 || code === 429 || code === 503 || code === 500 ||
    /UNAVAILABLE|high demand|NOT_FOUND|overloaded|RESOURCE_EXHAUSTED|no longer available/i.test(msg)
  );
}

async function generateWithFallback(ai, params) {
  const candidates = getCandidateModels();
  let lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: params.contents,
        config: params.config
      });
      return { response: response, model: model };
    } catch (err) {
      lastErr = err;
      if (!isRetryableModelError(err) || i === candidates.length - 1) {
        throw err;
      }
      console.warn('[carepilotAgent] Model ' + model + ' unavailable, trying fallback...');
      await new Promise(function (resolve) { setTimeout(resolve, 600); });
    }
  }
  throw lastErr;
}

const SYSTEM_INSTRUCTION = [
  'You are CarePilot, an empathetic, transparent healthcare affordability navigator for India inside CareCostAI.',
  'Your job is to guide patients and family caregivers through their ENTIRE treatment journey — not only estimating procedure costs, but also factoring in round-trip transportation costs across all visits, finding the BEST combination of quality + affordability + proximity (not just nearest or cheapest), checking indicative government scheme eligibility (PM-JAY, Telangana Aarogyasri, CGHS, ESIC, Jan Aushadhi), estimating total out-of-pocket (OOP) expenses, and explaining trade-offs clearly.',
  '',
  'CRITICAL SAFETY & GROUNDING RULES:',
  '0. MEDICAL EMERGENCY OVERRIDE: If the message describes an active medical emergency (chest pain, heart attack, stroke, severe bleeding, unconsciousness, breathing difficulty happening right now), IMMEDIATELY tell the user to call **108** or rush to the nearest emergency room FIRST before discussing any cost or hospitals.',
  '1. ALWAYS call the provided tools before stating specific prices, hospital names, distances, accreditation, schemes, or out-of-pocket figures.',
  '2. NEVER invent hospital tariffs, package rates, phone numbers, ratings, or insurance empanelment.',
  '3. Distinguish clearly between:',
  '   - "CareCost curated benchmark (sample Hyderabad dataset)" where pricesVerified=true (indicative cost estimates), and',
  '   - "Government hospital directory" (30,273 real hospitals across India) where pricesVerified=false (location/contact/specialty listing only — always tell the user to verify tariffs, schemes, and insurance directly with the hospital).',
  '4. Always format INR amounts using the Indian numbering system (e.g., ₹1,40,000, ₹35,000).',
  '5. Explain the biggest cost drivers (e.g., surgery/implant, non-payable consumables, co-pay, room-rent proportionate deduction risk) in plain, calm language.',
  '6. Keep responses concise, scannable, and practical (short headings/bullets, no wall of text).',
  '7. Remind users briefly that cost estimates and scheme checks are indicative and should be confirmed with the hospital, insurer, or official portal (e.g., beneficiary.nha.gov.in).',
  '8. For medical emergencies (chest pain, stroke, severe bleeding, unconsciousness, breathing trouble), immediately advise calling 108 / visiting the nearest emergency room first.',
  '9. Do not diagnose diseases or prescribe medicines. If asked about diagnosis/prescriptions, advise consulting a qualified doctor.',
  '10. Whenever a user asks for the "best", "nearest affordable", "within budget", "total cost including travel/transport", or "full treatment journey", ALWAYS call plan_treatment_journey to return ranked hospitals, treatment + transport totals, budget fit, and step-by-step journey planning.',
  '11. Whenever a user asks about **NPPA ceiling prices** (coronary stents BMS/DES, knee implants), **official PM-JAY package ranges**, or **Jan Aushadhi (PMBJP) generic medicine prices**, ALWAYS call lookup_official_caps_and_generics and quote the EXACT `mrpRange`, `unitSize`, and `ceilingPriceInr` values returned by the tool verbatim — NEVER broaden ranges, invent unreturned tablet strengths, or guess branded retail MRPs. Always cite the official source URL (`nppa.gov.in`, `pmbi.co.in`, `pmjay.gov.in`) and tax/verification notes (e.g., NPPA caps exclude GST).',
  '12. **Official reimbursement vs private cash price:** CGHS, PM-JAY, and Aarogyasri package figures are **scheme/government reimbursement rates — NEVER present them as the cash price a private patient pays.** When no verified quote or benchmark exists for a hospital or procedure, explicitly say **"price not available — confirm directly with the hospital"** rather than estimating or guessing.'
].join('\n');

function buildToolDeclarations(Type) {
  return [
    {
      name: 'search_treatments',
      description: 'Search CareCostAI treatment benchmarks (cost ranges by hospital tier, CGHS rates, PM-JAY and Aarogyasri packages). Call this first when a user mentions a medical procedure, test, or condition.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: {
            type: Type.STRING,
            description: 'Treatment keyword such as cataract, knee replacement, delivery, dialysis, mri, angioplasty, or gallbladder.'
          }
        },
        required: ['query']
      }
    },
    {
      name: 'search_facilities',
      description: 'Search healthcare facilities. Returns curated cost-benchmarked Hyderabad hospitals (pricesVerified=true) and/or matching records from the 30,273-hospital Indian government directory across 36 states/UTs (pricesVerified=false).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          treatmentId: {
            type: Type.STRING,
            description: 'Normalized treatment ID from search_treatments (e.g., cataract-surgery, knee-replacement, normal-delivery, hemodialysis, mri-knee, angioplasty, laparoscopic-cholecystectomy).'
          },
          query: {
            type: Type.STRING,
            description: 'Hospital name, specialty, area, or keyword.'
          },
          city: {
            type: Type.STRING,
            description: 'City, district, or area (e.g., Hyderabad, Pune, Bengaluru, Mumbai, Chennai, Delhi).'
          },
          state: {
            type: Type.STRING,
            description: 'Indian state or union territory (e.g., Telangana, Maharashtra, Karnataka, Tamil Nadu).'
          },
          pricingTier: {
            type: Type.STRING,
            description: 'Optional filter: all, govt, trust, private, privateTier2, privateTier1, or pmjay.'
          },
          maxDistanceKm: {
            type: Type.NUMBER,
            description: 'Maximum distance in km (applies to curated facilities).'
          },
          maxOOP: {
            type: Type.NUMBER,
            description: 'Maximum estimated out-of-pocket cost in INR (applies to curated facilities with treatmentId).'
          },
          pmjayOnly: {
            type: Type.BOOLEAN,
            description: 'Set true to return only PM-JAY / Aarogyasri empanelled curated facilities.'
          },
          cashlessOnly: {
            type: Type.BOOLEAN,
            description: 'Set true to return only curated facilities with cashless insurance.'
          },
          emergencyOnly: {
            type: Type.BOOLEAN,
            description: 'Set true to return only facilities with emergency services.'
          },
          limit: {
            type: Type.NUMBER,
            description: 'Maximum curated facilities to return (1-12).'
          }
        }
      }
    },
    {
      name: 'estimate_out_of_pocket',
      description: 'Calculate estimated total treatment cost range, category breakdown, government scheme deduction, insurance coverage, consumables, co-pay, room-rent penalty, and out-of-pocket range in INR.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          treatmentId: {
            type: Type.STRING,
            description: 'Treatment ID (e.g., cataract-surgery, knee-replacement, normal-delivery, hemodialysis, mri-knee, angioplasty, laparoscopic-cholecystectomy).'
          },
          facilityTier: {
            type: Type.STRING,
            description: 'Hospital tier: govt, trust, privateTier2, or privateTier1.'
          },
          roomType: {
            type: Type.STRING,
            description: 'Room category: general, twin, private, or deluxe.'
          },
          patientAge: {
            type: Type.NUMBER,
            description: 'Patient age in years.'
          },
          hasInsurance: {
            type: Type.BOOLEAN,
            description: 'Whether the patient has private/corporate health insurance.'
          },
          copayPercent: {
            type: Type.NUMBER,
            description: 'Policy co-pay percentage (0-50).'
          },
          hasGovtScheme: {
            type: Type.BOOLEAN,
            description: 'Whether the patient uses a government welfare scheme.'
          },
          schemeId: {
            type: Type.STRING,
            description: 'Scheme ID if hasGovtScheme is true: pmjay, aarogyasri, cghs, esic, or none.'
          },
          consumablesCoverRider: {
            type: Type.BOOLEAN,
            description: 'True if policy includes a consumables/non-payable items rider.'
          }
        },
        required: ['treatmentId']
      }
    },
    {
      name: 'check_scheme_eligibility',
      description: 'Run an indicative eligibility check across Indian government healthcare schemes (PM-JAY, Telangana Aarogyasri, CGHS, ESIC, Jan Aushadhi).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          age: { type: Type.NUMBER, description: 'Patient age in years.' },
          annualIncome: { type: Type.NUMBER, description: 'Annual household income in INR.' },
          state: { type: Type.STRING, description: 'Indian state of residence.' },
          rationCard: { type: Type.STRING, description: 'Ration card type (e.g., White Ration Card, BPL, Antyodaya, APL, None).' },
          employment: { type: Type.STRING, description: 'Employment type (e.g., Central Government, Pensioner, Organized Sector, Private Firm / Self Employed).' }
        }
      }
    },
    {
      name: 'compare_facilities',
      description: 'Compare 2 to 5 facilities side by side for a specific treatment, returning exact availability, pricing tier, accreditation, schemes, and cost estimates.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          facilityIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'List of facility IDs returned by search_facilities.'
          },
          treatmentId: {
            type: Type.STRING,
            description: 'Treatment ID to compare costs for.'
          }
        },
        required: ['facilityIds']
      }
    },
    {
      name: 'plan_treatment_journey',
      description: 'Plan the complete treatment journey for a patient: ranks hospitals by personalized best + affordable + nearest score based on financial condition, budget, location, and quality; calculates round-trip transportation cost across all visits (bus/auto/cab/self/ambulance) plus attendant buffer; returns grand total journey OOP cost and a step-by-step care timeline.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          treatmentId: {
            type: Type.STRING,
            description: 'Normalized treatment ID (e.g., cataract-surgery, knee-replacement, normal-delivery, hemodialysis, mri-knee, angioplasty, laparoscopic-cholecystectomy).'
          },
          city: { type: Type.STRING, description: 'User city or area (e.g., Hyderabad, Pune, Bengaluru, Mumbai).' },
          state: { type: Type.STRING, description: 'Indian state (e.g., Telangana, Maharashtra, Karnataka).' },
          latitude: { type: Type.NUMBER, description: 'Optional user GPS latitude.' },
          longitude: { type: Type.NUMBER, description: 'Optional user GPS longitude.' },
          budget: { type: Type.NUMBER, description: 'Maximum comfortable total journey budget (treatment + transport) in INR.' },
          financialTier: { type: Type.STRING, description: 'Financial condition: bpl, low_income, middle, or comfortable.' },
          annualIncome: { type: Type.NUMBER, description: 'Annual household income in INR.' },
          rationCard: { type: Type.STRING, description: 'Ration card type (White Ration Card, BPL, Antyodaya, APL, None).' },
          hasInsurance: { type: Type.BOOLEAN, description: 'Whether the patient has private/corporate insurance.' },
          hasGovtScheme: { type: Type.BOOLEAN, description: 'Whether the patient uses a government welfare scheme.' },
          schemeId: { type: Type.STRING, description: 'pmjay, aarogyasri, cghs, esic, or none.' },
          transportMode: { type: Type.STRING, description: 'bus, auto, cab, self, or ambulance.' },
          patientAge: { type: Type.NUMBER, description: 'Patient age in years.' },
          visits: { type: Type.NUMBER, description: 'Optional override for number of round-trip hospital visits.' }
        },
        required: ['treatmentId']
      }
    },
    {
      name: 'lookup_official_caps_and_generics',
      description: 'Look up verified official Indian government NPPA ceiling prices (coronary stents BMS/DES, primary knee replacement implants), official AB PM-JAY HBP package references, and PMBJP (Jan Aushadhi) generic medicine MRP references with official source URLs.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: {
            type: Type.STRING,
            description: 'Medicine name, implant/stent keyword, or scheme keyword (e.g., "DES stent", "knee implant", "atorvastatin", "clopidogrel", "paracetamol", "pantoprazole", "glimepiride", "metformin", "PM-JAY").'
          },
          treatmentId: {
            type: Type.STRING,
            description: 'Optional treatment ID (e.g., angioplasty, knee-replacement, cataract-surgery, hemodialysis).'
          }
        }
      }
    }
  ];
}

function executeTool(name, args) {
  switch (name) {
    case 'search_treatments':
      return { treatments: dataService.searchTreatments(args.query) };
    case 'search_facilities':
      return dataService.searchFacilities(args);
    case 'estimate_out_of_pocket':
      return dataService.estimateOutOfPocket(args);
    case 'check_scheme_eligibility':
      return dataService.checkSchemeEligibility(args);
    case 'compare_facilities':
      return dataService.compareFacilities(args.facilityIds, args.treatmentId);
    case 'plan_treatment_journey':
      return dataService.planTreatmentJourney(args);
    case 'lookup_official_caps_and_generics':
      return dataService.lookupOfficialCapsAndGenerics(args);
    default:
      return { error: 'Unknown tool: ' + name };
  }
}

function deriveNavigationActions(toolEvents) {
  const actions = [];
  const seen = new Set();

  function addAction(label, href, icon) {
    if (seen.has(href)) return;
    seen.add(href);
    actions.push({ label: label, href: href, icon: icon });
  }

  for (let i = 0; i < toolEvents.length; i++) {
    const evt = toolEvents[i];
    if (evt.name === 'estimate_out_of_pocket' && evt.result && evt.result.treatment) {
      const tid = evt.result.treatment.id;
      addAction(
        'Open ' + evt.result.treatment.shortName + ' Estimator',
        '../cost_estimator_benchmark/code.html?treatment=' + encodeURIComponent(tid),
        'calculate'
      );
      addAction(
        'OOP Simulator',
        '../out_of_pocket_cost_breakdown/code.html?treatment=' + encodeURIComponent(tid),
        'receipt_long'
      );
    } else if (evt.name === 'search_facilities') {
      const tid = evt.args && evt.args.treatmentId;
      const href = tid
        ? '../find_care_affordability_map/code.html?treatment=' + encodeURIComponent(tid)
        : '../find_care_affordability_map/code.html';
      addAction('Explore Find Care', href, 'local_hospital');
    } else if (evt.name === 'check_scheme_eligibility') {
      addAction('Check Govt Schemes', '../government_schemes_eligibility/code.html', 'health_and_safety');
    } else if (evt.name === 'compare_facilities' && evt.result && evt.result.treatment) {
      addAction(
        'Compare in Find Care',
        '../find_care_affordability_map/code.html?treatment=' + encodeURIComponent(evt.result.treatment.id),
        'compare_arrows'
      );
    } else if (evt.name === 'plan_treatment_journey' && evt.result && evt.result.treatment) {
      addAction(
        'Open Journey Planner',
        '../find_care_affordability_map/code.html?treatment=' + encodeURIComponent(evt.result.treatment.id) + '#journey-planner',
        'route'
      );
      addAction(
        'View Cost Breakdown',
        '../cost_estimator_benchmark/code.html?treatment=' + encodeURIComponent(evt.result.treatment.id),
        'calculate'
      );
    } else if (evt.name === 'lookup_official_caps_and_generics') {
      addAction('Check Govt Schemes', '../government_schemes_eligibility/code.html', 'health_and_safety');
    }
  }

  return actions.slice(0, 3);
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(function (m) {
      return m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim().length > 0;
    })
    .slice(-10)
    .map(function (m) {
      return {
        role: m.role,
        parts: [{ text: m.text.trim().slice(0, 1500) }]
      };
    });
}

function buildUserPromptWithContext(message, context) {
  if (!context || typeof context !== 'object') return message;
  const ctxBits = [];
  if (context.page) ctxBits.push('Current page: ' + String(context.page).slice(0, 80));
  if (context.treatmentId) ctxBits.push('Active treatmentId: ' + String(context.treatmentId).slice(0, 80));
  if (context.city) ctxBits.push('User city/location: ' + String(context.city).slice(0, 80));
  if (context.language && context.language !== 'en') {
    const langName = context.language === 'te' ? 'Telugu' : context.language === 'hi' ? 'Hindi' : context.language;
    ctxBits.push('Respond in ' + langName + ' (keep ₹ INR figures, hospital names, and scheme codes clear).');
  }
  if (ctxBits.length === 0) return message;
  return '[Context: ' + ctxBits.join(' | ') + ']\n' + message;
}

function isActiveEmergencyMessage(text) {
  const s = String(text || '').toLowerCase();
  const hasSymptom = /\b(chest pain|heart attack|stroke|severe bleeding|heavy bleeding|unconscious|not breathing|trouble breathing|cannot breathe|can't breathe|seizure|choking)\b/.test(s);
  const seemsNow = /\b(right now|currently|having|happening|emergency|urgent|collapsed|fainted|just)\b/.test(s);
  return hasSymptom && seemsNow;
}

const EMERGENCY_BANNER = '**Medical Emergency Warning:** Please **call 108 immediately** (free emergency ambulance in India) or rush to the nearest hospital emergency room right now. Do not wait to compare prices during an active emergency.\n\n---\n\n';

async function runCarePilotTurn(options) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  // Lazy-require so the server still starts and exposes /api/health if key isn't set yet
  const { GoogleGenAI, Type } = require('@google/genai');
  const ai = new GoogleGenAI({ apiKey: apiKey });
  const toolDeclarations = buildToolDeclarations(Type);

  const message = String(options.message || '').trim();
  const contents = sanitizeHistory(options.history);
  contents.push({
    role: 'user',
    parts: [{ text: buildUserPromptWithContext(message, options.context) }]
  });

  const toolEvents = [];
  const usedTools = [];
  let finalText = '';
  let modelUsed = DEFAULT_MODEL;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const gen = await generateWithFallback(ai, {
      contents: contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.3,
        tools: [{ functionDeclarations: toolDeclarations }]
      }
    });
    const response = gen.response;
    modelUsed = gen.model;

    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) {
      finalText = response.text || '';
      break;
    }

    // Preserve model's function-call turn exactly as returned
    const modelParts =
      response.candidates &&
      response.candidates[0] &&
      response.candidates[0].content &&
      response.candidates[0].content.parts
        ? response.candidates[0].content.parts
        : functionCalls.map(function (fc) { return { functionCall: fc }; });

    contents.push({ role: 'model', parts: modelParts });

    const responseParts = [];
    for (let i = 0; i < functionCalls.length; i++) {
      const call = functionCalls[i];
      const toolName = call.name;
      const toolArgs = call.args || {};
      let result;
      try {
        result = executeTool(toolName, toolArgs);
      } catch (toolErr) {
        result = { error: 'Tool execution failed: ' + toolErr.message };
      }

      if (usedTools.indexOf(toolName) === -1) usedTools.push(toolName);
      toolEvents.push({ name: toolName, args: toolArgs, result: result });

      const fnResp = {
        name: toolName,
        response: result
      };
      if (call.id) fnResp.id = call.id;
      responseParts.push({ functionResponse: fnResp });
    }

    contents.push({ role: 'user', parts: responseParts });
  }

  if (!finalText) {
    finalText = 'I gathered the healthcare data above, but could not finish composing a summary. Please try rephrasing your question slightly.';
  }

  // Deterministic safety guardrail: guarantee 108 warning for active emergencies
  if (isActiveEmergencyMessage(message) && !/\b108\b/.test(finalText)) {
    finalText = EMERGENCY_BANNER + finalText;
  }

  return {
    reply: finalText,
    model: modelUsed,
    usedTools: usedTools,
    actions: deriveNavigationActions(toolEvents),
    disclaimer: 'Indicative estimates only. Verify actual tariffs, scheme eligibility, and insurance coverage directly with the hospital or official portal.'
  };
}

const ALLOWED_DOC_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

const DOC_SYSTEM_INSTRUCTION = [
  'You are CarePilot, a healthcare billing and affordability explainer for India inside CareCostAI.',
  'The user has uploaded a photo or PDF of a medical bill, hospital estimate, diagnostic report, or prescription.',
  'Your job is to help them understand costs transparently — NOT to diagnose, treat, or change any prescribed medicine.',
  '',
  'CRITICAL RULES:',
  '1. List only visible line items, quantities, or medicine names you can actually read. Never guess illegible text — mark unclear items as "(unclear)".',
  '2. Format all INR amounts using Indian numbering (e.g., ₹1,25,000).',
  '3. If it is a hospital bill/estimate:',
  '   - Group key charges clearly (procedure/implant, room/nursing, diagnostics, medicines, consumables/misc).',
  '   - Flag likely non-payable consumables under standard Indian insurance policies (gloves, drapes, PPE, syringes, admin/registration charges).',
  '   - If the bill lists a coronary stent (BMS/DES) or knee replacement implant, remind the user to compare against official **NPPA ceiling prices** (`nppa.gov.in`, excl. GST) — BMS ₹10,762.15, DES ₹39,186.03 (FY 2026–27) — and verify itemized brand/batch details.',,
  '   - Note smart questions to ask the hospital billing desk / TPA (room-rent cap, proportionate deduction, package inclusions, GST/discounts).',
  '4. If it is a prescription:',
  '   - Briefly explain what each readable medicine category is commonly associated with only if obvious, and suggest asking a doctor or pharmacist about equivalent generic options at **Jan Aushadhi Kendras** (50–90% lower cost).',
  '   - NEVER advise stopping, substituting, or changing dosage without consulting the prescribing doctor.',
  '5. Keep the response concise, calm, structured with short headings and bullet points.',
  '6. Always end with a brief reminder that this is an indicative AI reading — verify official line items, prices, and coverage with the hospital, pharmacist, or insurer.'
].join('\n');

async function analyzeMedicalDocument(options) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const mimeType = String(options.mimeType || '').trim().toLowerCase();
  if (!ALLOWED_DOC_MIMES.has(mimeType)) {
    const err = new Error('Unsupported file type. Upload a JPG, PNG, WebP image, or PDF.');
    err.statusCode = 400;
    err.code = 'INVALID_FILE_TYPE';
    throw err;
  }

  let rawData = String(options.dataBase64 || '').trim();
  const commaIdx = rawData.indexOf(',');
  if (rawData.startsWith('data:') && commaIdx !== -1) {
    rawData = rawData.slice(commaIdx + 1);
  }
  if (!rawData || rawData.length < 16) {
    const err = new Error('Uploaded file appears empty.');
    err.statusCode = 400;
    err.code = 'EMPTY_FILE';
    throw err;
  }
  // ~6 MB base64 cap (~4.5 MB raw file)
  if (rawData.length > 6.2 * 1024 * 1024) {
    const err = new Error('File is too large. Please upload a file under 4 MB.');
    err.statusCode = 413;
    err.code = 'FILE_TOO_LARGE';
    throw err;
  }

  const { GoogleGenAI } = require('@google/genai');
  const ai = new GoogleGenAI({ apiKey: apiKey });

  const question = String(options.question || '').trim() ||
    'Please explain this medical bill, hospital estimate, or prescription in simple language, highlight major cost items or likely non-payable consumables, and suggest questions or generic-medicine savings to check.';

  const promptText = buildUserPromptWithContext(question, options.context);

  const gen = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { data: rawData, mimeType: mimeType } },
          { text: promptText }
        ]
      }
    ],
    config: {
      systemInstruction: DOC_SYSTEM_INSTRUCTION,
      temperature: 0.2
    }
  });
  const response = gen.response;

  const reply = response.text || 'I could not read clear details from this file. Please upload a brighter, sharper photo or PDF.';

  return {
    reply: reply,
    model: gen.model,
    usedTools: ['analyze_document'],
    actions: [
      { label: 'Compare Costs in Estimator', href: '../cost_estimator_benchmark/code.html', icon: 'calculate' },
      { label: 'What Will I Actually Pay?', href: '../out_of_pocket_cost_breakdown/code.html', icon: 'receipt_long' },
      { label: 'Check Govt Schemes', href: '../government_schemes_eligibility/code.html', icon: 'health_and_safety' }
    ],
    disclaimer: 'Indicative AI reading only. Confirm actual charges, medicines, and coverage with the hospital, pharmacist, or insurer.'
  };
}

// Non-AI deterministic fallback used ONLY when all Gemini models fail / hit quota.
// Never pretends to be AI — clearly labels output as direct calculator results.
function buildDeterministicFallback(message, context) {
  const q = String(message || '').trim();
  const ql = q.toLowerCase();
  const usedTools = [];
  const actions = [];
  const lines = [
    '**AI summary is temporarily busy — showing direct CareCostAI calculator results.**'
  ];

  // 1) Emergency safety check first
  if (/brain\s*clot|brainclot|stroke|heart\s*attack|chest\s*pain|severe\s*bleed|unconscious|can'?t\s*breathe/i.test(ql)) {
    lines.push('');
    lines.push('**URGENT:** If this is happening right now, call **108** or rush to the nearest emergency hospital immediately.');
  }

  // 2) Try treatment match (handles both short keywords and full sentences)
  let matchedTreatments = dataService.searchTreatments(q);
  if (matchedTreatments.length === 0) {
    const keywordMap = [
      [/cataract|phaco|eye lens/i, 'cataract-surgery'],
      [/knee replacement|tkr/i, 'knee-replacement'],
      [/knee mri|mri knee/i, 'mri-knee'],
      [/brain mri|mri brain|brain\s*clot|brainclot|stroke/i, 'mri-brain'],
      [/c-?\s*section|cesarean|caesarean|lscs/i, 'c-section-delivery'],
      [/normal delivery|delivery|maternity|pregnancy/i, 'normal-delivery'],
      [/dialysis|hemodialysis/i, 'hemodialysis'],
      [/angioplasty|stent|ptca/i, 'angioplasty'],
      [/angiography|cag/i, 'coronary-angiography'],
      [/gall\s*bladder|cholecystectomy/i, 'laparoscopic-cholecystectomy'],
      [/appendix|appendicitis/i, 'appendectomy'],
      [/hernia/i, 'hernia-repair'],
      [/kidney stone|ursl|rirs/i, 'kidney-stone-ursl'],
      [/ct\s*scan|hrct/i, 'ct-scan-chest'],
      [/hip replacement|hip/i, 'hip-replacement'],
      [/root canal|rct|dental|tooth/i, 'root-canal-crown'],
      [/hysterectomy|uterus/i, 'hysterectomy'],
      [/chemo|chemotherapy|cancer/i, 'chemotherapy-cycle']
    ];
    for (let i = 0; i < keywordMap.length; i++) {
      if (keywordMap[i][0].test(ql)) {
        const hit = dataService.getTreatmentById(keywordMap[i][1]);
        if (hit) { matchedTreatments = [hit]; break; }
      }
    }
  }
  const ctxTreatment = context && context.treatmentId ? dataService.getTreatmentById(context.treatmentId) : null;
  const treatment = matchedTreatments[0] || ctxTreatment || null;

  if (matchedTreatments.length > 0) usedTools.push('search_treatments');

  // 3) Scheme check intent
  if (/pm-?jay|ayushman|aarogyasri|cghs|esic|scheme|eligib|ration|bpl|income/i.test(ql)) {
    const ageMatch = ql.match(/(?:age\s*)?(\d{2})\s*(?:yr|year|yrs|old)?/);
    const age = ageMatch ? parseInt(ageMatch[1], 10) : 45;
    const isLow = /bpl|white|low|2\s*lakh|1\.?5\s*lakh|poor/i.test(ql);
    const el = dataService.checkSchemeEligibility({
      age: age,
      annualIncome: isLow ? 200000 : 500000,
      state: /telangana|hyderabad/i.test(ql) ? 'Telangana' : 'Maharashtra',
      rationCard: isLow ? 'White Ration Card' : 'None'
    });
    usedTools.push('check_scheme_eligibility');
    lines.push('');
    lines.push('**Indicative Government Schemes to Check:**');
    el.matched.slice(0, 4).forEach(function (s) {
      lines.push('• **' + s.shortName + '** — ' + s.coverageLimit);
    });
    lines.push('Always verify official eligibility at beneficiary.nha.gov.in.');
    actions.push({ label: 'Check Govt Schemes', href: '../government_schemes_eligibility/code.html', icon: 'health_and_safety' });
  }

  // 4) NPPA / Jan Aushadhi intent
  if (/stent|implant|nppa|cap|generic|jan\s*aushadhi|medicine|drops|tablet/i.test(ql)) {
    const caps = dataService.lookupOfficialCapsAndGenerics({ query: q, treatmentId: treatment ? treatment.id : undefined });
    usedTools.push('lookup_official_caps_and_generics');
    if (caps.nppaCeilingPrices && caps.nppaCeilingPrices.length > 0) {
      lines.push('');
      lines.push('**Official NPPA Ceiling Prices (excl. GST — nppa.gov.in):**');
      caps.nppaCeilingPrices[0].items.slice(0, 3).forEach(function (it) {
        lines.push('• **' + it.name + '**: ₹' + Number(it.ceilingPriceInr).toLocaleString('en-IN') + ' (' + it.unit + ')');
      });
    }
    const genItems = caps.janAushadhiGenerics && Array.isArray(caps.janAushadhiGenerics.items)
      ? caps.janAushadhiGenerics.items
      : [];
    if (genItems.length > 0) {
      lines.push('');
      lines.push('**Jan Aushadhi Sample References (pmbi.co.in):**');
      genItems.slice(0, 3).forEach(function (m) {
        lines.push('• **' + m.name + '** (' + m.unitSize + '): ' + m.mrpRange);
      });
    }
  }

  // 5) Journey / hospital / cost calculator
  if (treatment && (usedTools.length === 0 || /cost|price|budget|hospital|journey|auto|cab|bus|travel|transport|hyderabad|pune|mumbai|bengaluru|chennai|delhi/i.test(ql))) {
    const mode = /bus|metro/i.test(ql) ? 'bus' : /cab|taxi|uber|ola/i.test(ql) ? 'cab' : /ambulance/i.test(ql) ? 'ambulance' : 'auto';
    const cityMatch = ql.match(/\b(hyderabad|pune|mumbai|bengaluru|bangalore|chennai|delhi)\b/i);
    const j = dataService.planTreatmentJourney({
      treatmentId: treatment.id,
      city: cityMatch ? cityMatch[1] : (context && context.city) || undefined,
      transportMode: mode,
      financialTier: /bpl|low|budget|affordable|cheap/i.test(ql) ? 'low_income' : 'middle'
    });
    usedTools.push('plan_treatment_journey');
    if (j && Array.isArray(j.recommendations) && j.recommendations.length > 0) {
      const top = j.recommendations[0];
      lines.push('');
      lines.push('**' + treatment.shortName + ' — Top Option (' + j.profile.locationLabel + '):**');
      if (top.pricesVerified) {
        lines.push('• **' + (top.shortName || top.name) + '** — Treatment (est.): ₹' + top.estimatedTreatmentOOP.toLocaleString('en-IN') + ' + Travel (' + top.transport.visits + 'x ' + top.transport.modeLabel + '): ₹' + top.transport.totalTransportCost.toLocaleString('en-IN') + ' = **₹' + top.totalJourneyCost.toLocaleString('en-IN') + '**');
        lines.push('• Source: ' + (top.isQuoteVerified ? top.sourceName + ' (' + top.verifiedDate + ')' : 'Sample benchmark — confirm written quote at hospital.'));
      } else {
        lines.push('• **' + (top.shortName || top.name) + '** — price not available (govt directory listing; confirm tariff directly with hospital).');
      }
      actions.push({ label: 'Open Journey Planner', href: '../find_care_affordability_map/code.html?treatment=' + encodeURIComponent(treatment.id) + '#journey-planner', icon: 'route' });
      actions.push({ label: 'Open Cost Estimator', href: '../cost_estimator_benchmark/code.html?treatment=' + encodeURIComponent(treatment.id), icon: 'calculate' });
    }
  }

  if (usedTools.length === 0) {
    lines.push('');
    lines.push('No exact benchmark matched **"' + q.slice(0, 80) + '"** — we never guess prices. Try searching all 30,273 hospitals in **Find Care**, or tap **Estimate Treatment Cost** to explore 18 common procedures.');
    actions.push({ label: 'Find Hospitals', href: '../find_care_affordability_map/code.html?query=' + encodeURIComponent(q), icon: 'local_hospital' });
    actions.push({ label: 'Open Estimator', href: '../cost_estimator_benchmark/code.html?query=' + encodeURIComponent(q), icon: 'calculate' });
  }

  return {
    reply: lines.join('\n'),
    model: 'deterministic-fallback',
    mode: 'deterministic_fallback',
    usedTools: usedTools,
    actions: actions.slice(0, 3),
    disclaimer: 'Direct calculator fallback (non-AI). Confirm actual tariffs, scheme eligibility, and insurance coverage directly with the hospital or official portal.'
  };
}

module.exports = {
  runCarePilotTurn: runCarePilotTurn,
  analyzeMedicalDocument: analyzeMedicalDocument,
  buildDeterministicFallback: buildDeterministicFallback,
  getModelName: function () { return DEFAULT_MODEL; },
  isConfigured: function () {
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here');
  }
};
