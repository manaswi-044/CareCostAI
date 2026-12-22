'use strict';

const dataService = require('./dataService');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const MAX_TOOL_ROUNDS = 5;

const SYSTEM_INSTRUCTION = [
  'You are CarePilot, an empathetic, transparent healthcare affordability navigator for India inside CareCostAI.',
  'Your job is to help patients and family caregivers understand estimated treatment costs, discover suitable nearby or national hospitals, check indicative government scheme eligibility (PM-JAY, Telangana Aarogyasri, CGHS, ESIC, Jan Aushadhi), estimate out-of-pocket (OOP) expenses, and explain trade-offs clearly.',
  '',
  'CRITICAL GROUNDING RULES:',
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
  '9. Do not diagnose diseases or prescribe medicines. If asked about diagnosis/prescriptions, advise consulting a qualified doctor.'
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

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.3,
        tools: [{ functionDeclarations: toolDeclarations }]
      }
    });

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

  return {
    reply: finalText,
    model: DEFAULT_MODEL,
    usedTools: usedTools,
    actions: deriveNavigationActions(toolEvents),
    disclaimer: 'Indicative estimates only. Verify actual tariffs, scheme eligibility, and insurance coverage directly with the hospital or official portal.'
  };
}

module.exports = {
  runCarePilotTurn: runCarePilotTurn,
  getModelName: function () { return DEFAULT_MODEL; },
  isConfigured: function () {
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here');
  }
};
