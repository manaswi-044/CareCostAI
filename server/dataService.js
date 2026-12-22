'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'stitch_carecost_ai', 'data');

const treatments = require(path.join(DATA_DIR, 'treatments.js'));
const curatedFacilities = require(path.join(DATA_DIR, 'facilities.js'));
const governmentSchemes = require(path.join(DATA_DIR, 'governmentSchemes.js'));
const insuranceRules = require(path.join(DATA_DIR, 'insurance.js'));

// Load the 30,273-record Indian government hospital directory once at startup
let directoryIndex = [];
let directoryStates = [];

(function loadDirectoryIndex() {
  const jsonPath = path.join(DATA_DIR, 'realHospitals.json');
  try {
    const raw = fs.readFileSync(jsonPath, 'utf8');
    const records = JSON.parse(raw);
    const stateSet = new Set();

    directoryIndex = records.map(function (r) {
      const state = String(r.state || '').trim();
      const city = String(r.city || '').trim();
      const district = String(r.district || '').trim();
      const area = String(r.area || '').trim();
      const name = String(r.name || '').trim();
      const specialties = String(r.specialties || '').trim();
      const pincode = String(r.pincode || '').trim();
      const careType = String(r.careType || r.category || '').trim();
      const emergency = /yes|24|emergency/i.test(String(r.emergencyServices || ''));

      if (state) stateSet.add(state);

      return {
        record: {
          id: r.id,
          name: name,
          address: String(r.address || area || '').trim(),
          area: area,
          city: city,
          district: district,
          state: state,
          pincode: pincode,
          phone: String(r.phone || '').trim(),
          website: String(r.website || '').trim(),
          specialties: specialties,
          category: String(r.category || '').trim(),
          careType: careType || 'Hospital',
          accreditation: String(r.accreditation || '').trim(),
          emergencyServices: String(r.emergencyServices || '').trim(),
          emergency: emergency,
          latitude: typeof r.latitude === 'number' && Number.isFinite(r.latitude) ? r.latitude : null,
          longitude: typeof r.longitude === 'number' && Number.isFinite(r.longitude) ? r.longitude : null,
          source: 'Government hospital directory',
          pricesVerified: false
        },
        _haystack: [name, area, city, district, state, pincode, specialties, careType].join(' ').toLowerCase(),
        _state: state.toLowerCase(),
        _city: [city, district, area].join(' ').toLowerCase(),
        _specialties: specialties.toLowerCase(),
        _emergency: emergency
      };
    });

    directoryStates = Array.from(stateSet).sort();
  } catch (err) {
    console.warn('[dataService] Failed to load realHospitals.json:', err.message);
    directoryIndex = [];
    directoryStates = [];
  }
})();

// Reconcile ID mismatch between treatments.js ("laparoscopic-cholecystectomy")
// and facilities.js ("lap-cholecystectomy")
const FACILITY_COST_KEY_MAP = {
  'laparoscopic-cholecystectomy': 'lap-cholecystectomy',
  'lap-cholecystectomy': 'lap-cholecystectomy'
};

const TREATMENT_ID_ALIASES = {
  'cataract': 'cataract-surgery',
  'cataract surgery': 'cataract-surgery',
  'phaco': 'cataract-surgery',
  'eye': 'cataract-surgery',
  'knee': 'knee-replacement',
  'knee replacement': 'knee-replacement',
  'tkr': 'knee-replacement',
  'delivery': 'normal-delivery',
  'normal delivery': 'normal-delivery',
  'maternity': 'normal-delivery',
  'childbirth': 'normal-delivery',
  'dialysis': 'hemodialysis',
  'hemodialysis': 'hemodialysis',
  'kidney dialysis': 'hemodialysis',
  'mri': 'mri-knee',
  'mri knee': 'mri-knee',
  'knee mri': 'mri-knee',
  'angioplasty': 'angioplasty',
  'stent': 'angioplasty',
  'ptca': 'angioplasty',
  'heart stent': 'angioplasty',
  'gallbladder': 'laparoscopic-cholecystectomy',
  'gallbladder surgery': 'laparoscopic-cholecystectomy',
  'cholecystectomy': 'laparoscopic-cholecystectomy',
  'lap-cholecystectomy': 'laparoscopic-cholecystectomy',
  'laparoscopic-cholecystectomy': 'laparoscopic-cholecystectomy'
};

function normalizeTreatmentId(input) {
  if (!input) return null;
  const raw = String(input).trim().toLowerCase();
  if (treatments.some(function (t) { return t.id === raw; })) return raw;
  return TREATMENT_ID_ALIASES[raw] || raw;
}

function getFacilityCostKey(treatmentId) {
  const norm = normalizeTreatmentId(treatmentId);
  if (!norm) return null;
  return FACILITY_COST_KEY_MAP[norm] || norm;
}

function getTreatmentById(id) {
  const norm = normalizeTreatmentId(id);
  if (!norm) return null;
  return treatments.find(function (t) { return t.id === norm; }) || null;
}

function getCuratedFacilityById(id) {
  if (!id) return null;
  const raw = String(id).trim();
  return curatedFacilities.find(function (f) { return f.id === raw; }) || null;
}

function getStats() {
  return {
    treatments: treatments.length,
    curatedFacilities: curatedFacilities.length,
    directoryHospitals: directoryIndex.length,
    statesCovered: directoryStates.length,
    governmentSchemes: governmentSchemes.length,
    insuranceProviders: insuranceRules.providers.length
  };
}

function getMeta() {
  return {
    stats: getStats(),
    treatments: treatments.map(function (t) {
      return {
        id: t.id,
        name: t.name,
        shortName: t.shortName,
        category: t.category,
        popular: Boolean(t.popular)
      };
    }),
    states: directoryStates,
    schemes: governmentSchemes.map(function (s) {
      return { id: s.id, shortName: s.shortName, coverageLimit: s.coverageLimit };
    })
  };
}

function searchTreatments(query) {
  const q = String(query || '').trim().toLowerCase();
  const matches = !q
    ? treatments
    : treatments.filter(function (t) {
        return (
          t.id.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.shortName.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      });

  // Also try alias resolution
  if (matches.length === 0 && q) {
    const aliasId = TREATMENT_ID_ALIASES[q];
    if (aliasId) {
      const found = getTreatmentById(aliasId);
      if (found) matches.push(found);
    }
  }

  return matches.map(function (t) {
    return {
      id: t.id,
      name: t.name,
      shortName: t.shortName,
      category: t.category,
      description: t.description,
      typicalStay: t.typicalStay,
      recoveryDays: t.recoveryDays,
      costs: t.costs,
      cghsRate: t.cghsRate,
      pmjayPackage: t.pmjayPackage,
      aarogyasriPackage: t.aarogyasriPackage
    };
  });
}

function searchDirectoryHospitals(options) {
  const opts = options || {};
  const q = String(opts.q || opts.query || '').trim().toLowerCase();
  const state = String(opts.state || '').trim().toLowerCase();
  const city = String(opts.city || '').trim().toLowerCase();
  const specialty = String(opts.specialty || '').trim().toLowerCase();
  const pincode = String(opts.pincode || '').trim();
  const emergencyOnly = opts.emergency === true || opts.emergency === 'true' || opts.emergency === '1';

  const limitRaw = parseInt(opts.limit, 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 20;
  const offsetRaw = parseInt(opts.offset, 10);
  const offset = Number.isFinite(offsetRaw) && offsetRaw > 0 ? offsetRaw : 0;

  // Split query into tokens so "apollo pune" matches both terms anywhere
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const matched = [];
  const exactCityMatches = [];
  for (let i = 0; i < directoryIndex.length; i++) {
    const entry = directoryIndex[i];
    if (state && !entry._state.includes(state)) continue;
    if (city && !entry._city.includes(city)) continue;
    if (pincode && entry.record.pincode !== pincode) continue;
    if (emergencyOnly && !entry._emergency) continue;
    if (specialty && !entry._specialties.includes(specialty) && !entry._haystack.includes(specialty)) continue;

    let tokensOk = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!entry._haystack.includes(tokens[t])) {
        tokensOk = false;
        break;
      }
    }
    if (!tokensOk) continue;

    // Prefer true city/district matches over incidental street-name matches (e.g. "Pune Road" in Surat)
    const isExactPlace =
      (city && (entry.record.district.toLowerCase() === city || entry.record.city.toLowerCase() === city)) ||
      (q && (entry.record.district.toLowerCase() === q || entry.record.city.toLowerCase() === q));
    if (isExactPlace) exactCityMatches.push(entry.record);
    else matched.push(entry.record);
  }

  const ordered = exactCityMatches.concat(matched);

  return {
    total: ordered.length,
    offset: offset,
    limit: limit,
    results: ordered.slice(offset, offset + limit)
  };
}

function searchFacilities(criteria) {
  const c = criteria || {};
  const treatmentId = c.treatmentId ? normalizeTreatmentId(c.treatmentId) : null;
  const costKey = treatmentId ? getFacilityCostKey(treatmentId) : null;
  const query = String(c.query || '').trim().toLowerCase();
  const city = String(c.city || '').trim().toLowerCase();
  const state = String(c.state || '').trim().toLowerCase();
  const pricingTier = String(c.pricingTier || c.facilityType || '').trim().toLowerCase();
  const maxDistanceKm = Number(c.maxDistanceKm);
  const maxOOP = Number(c.maxOOP);
  const pmjayOnly = Boolean(c.pmjayOnly);
  const cashlessOnly = Boolean(c.cashlessOnly);
  const emergencyOnly = Boolean(c.emergencyOnly || c.emergency);
  const includeDirectory = c.includeDirectory !== false;
  const limitRaw = parseInt(c.limit, 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 20) : 8;

  // 1) Curated Hyderabad facilities (with verified benchmark cost objects)
  let curated = curatedFacilities.slice();

  if (costKey) {
    curated = curated.filter(function (f) {
      return f.procedureCosts && f.procedureCosts[costKey] !== null && f.procedureCosts[costKey] !== undefined;
    });
  }
  if (city) {
    curated = curated.filter(function (f) {
      return f.city.toLowerCase().includes(city) || f.area.toLowerCase().includes(city);
    });
  }
  if (state) {
    curated = curated.filter(function (f) {
      return f.city.toLowerCase().includes(state);
    });
  }
  if (pricingTier && pricingTier !== 'all') {
    if (pricingTier === 'private') {
      curated = curated.filter(function (f) { return f.pricingTier.startsWith('private'); });
    } else if (pricingTier === 'pmjay') {
      curated = curated.filter(function (f) {
        return f.govtSchemes.includes('PM-JAY') || f.govtSchemes.includes('Aarogyasri');
      });
    } else {
      curated = curated.filter(function (f) { return f.pricingTier.toLowerCase() === pricingTier; });
    }
  }
  if (pmjayOnly) {
    curated = curated.filter(function (f) {
      return f.govtSchemes.includes('PM-JAY') || f.govtSchemes.includes('Aarogyasri');
    });
  }
  if (cashlessOnly) {
    curated = curated.filter(function (f) { return f.cashlessInsurance === true; });
  }
  if (emergencyOnly) {
    curated = curated.filter(function (f) { return f.emergency === true; });
  }
  if (Number.isFinite(maxDistanceKm) && maxDistanceKm > 0) {
    curated = curated.filter(function (f) { return f.distanceKm <= maxDistanceKm; });
  }
  if (Number.isFinite(maxOOP) && maxOOP >= 0 && costKey) {
    curated = curated.filter(function (f) {
      const proc = f.procedureCosts[costKey];
      return proc && proc.oopEstimated <= maxOOP;
    });
  }
  if (query) {
    const tokens = query.split(/\s+/).filter(Boolean);
    curated = curated.filter(function (f) {
      const hay = [f.name, f.area, f.city, f.type, f.specialties.join(' '), f.govtSchemes.join(' ')].join(' ').toLowerCase();
      return tokens.every(function (t) { return hay.includes(t); });
    });
  }

  // Sort curated by estimated OOP if treatment provided, else rating desc
  if (costKey) {
    curated.sort(function (a, b) {
      return a.procedureCosts[costKey].oopEstimated - b.procedureCosts[costKey].oopEstimated;
    });
  } else {
    curated.sort(function (a, b) { return b.rating - a.rating; });
  }

  const curatedResults = curated.slice(0, limit).map(function (f) {
    const proc = costKey && f.procedureCosts ? f.procedureCosts[costKey] : null;
    return {
      id: f.id,
      name: f.name,
      shortName: f.shortName,
      type: f.type,
      area: f.area,
      city: f.city,
      distanceKm: f.distanceKm,
      rating: f.rating,
      phone: f.phone,
      emergency: f.emergency,
      pricingTier: f.pricingTier,
      accreditation: f.accreditation,
      cashlessInsurance: f.cashlessInsurance,
      govtSchemes: f.govtSchemes,
      tpas: f.tpas,
      specialties: f.specialties,
      source: 'CareCost curated benchmark (sample Hyderabad dataset)',
      pricesVerified: true,
      procedureEstimate: proc
        ? {
            treatmentId: treatmentId,
            min: proc.min,
            typical: proc.typical,
            max: proc.max,
            oopEstimated: proc.oopEstimated,
            packageNote: proc.packageNote
          }
        : null
    };
  });

  // 2) National government directory (only when no strict OOP/curated-scheme filter blocks it,
  // or when curated matches are empty / user searches another city/state)
  let directoryMatches = { total: 0, results: [] };
  let emergencyNote = null;
  const canQueryDirectory =
    includeDirectory &&
    !pmjayOnly &&
    !cashlessOnly &&
    !(Number.isFinite(maxOOP) && maxOOP >= 0) &&
    (curatedResults.length < 3 || city || state || query);

  if (canQueryDirectory) {
    const treatmentObj = treatmentId ? getTreatmentById(treatmentId) : null;
    const dirLimit = Math.max(1, Math.min(limit, 6));
    const dirOpts = {
      q: query,
      city: city,
      state: state,
      specialty: !query && treatmentObj ? treatmentObj.category : '',
      emergency: emergencyOnly,
      limit: dirLimit
    };
    directoryMatches = searchDirectoryHospitals(dirOpts);

    // Government directory CSV rarely populates Emergency_Services (only 2 of 30,273 rows).
    // Relax the flag if empty and surface an explicit warning so the AI never lies or returns blank.
    if (directoryMatches.total === 0 && emergencyOnly) {
      directoryMatches = searchDirectoryHospitals({
        q: query,
        city: city,
        state: state,
        specialty: !query && treatmentObj ? treatmentObj.category : '',
        emergency: false,
        limit: dirLimit
      });
      if (directoryMatches.total > 0) {
        emergencyNote = 'The national government directory omits emergency-service flags for most hospitals. Call ahead to confirm 24x7 emergency availability (or call 108 for urgent care).';
      }
    }

    // If specialty filter emptied results in another city, relax specialty while keeping location
    if (directoryMatches.total === 0 && dirOpts.specialty) {
      directoryMatches = searchDirectoryHospitals({
        q: query,
        city: city,
        state: state,
        emergency: false,
        limit: dirLimit
      });
    }
  }

  return {
    curatedCount: curatedResults.length,
    curatedFacilities: curatedResults,
    directoryTotal: directoryMatches.total,
    emergencyNote: emergencyNote,
    directoryFacilities: directoryMatches.results.map(function (h) {
      return {
        id: h.id,
        name: h.name,
        area: h.area,
        city: h.city || h.district,
        district: h.district,
        state: h.state,
        pincode: h.pincode,
        phone: h.phone,
        careType: h.careType,
        accreditation: h.accreditation,
        specialties: h.specialties,
        emergency: h.emergency,
        source: h.source,
        pricesVerified: false,
        note: 'Directory listing only — tariffs, insurance empanelment, and govt scheme participation must be verified directly with the hospital.'
      };
    })
  };
}

function estimateOutOfPocket(params) {
  const p = params || {};
  const treatment = getTreatmentById(p.treatmentId || 'cataract-surgery');
  if (!treatment) {
    return {
      error: 'Unknown treatmentId. Use search_treatments first to find a valid treatment ID.',
      availableTreatmentIds: treatments.map(function (t) { return t.id; })
    };
  }

  const validTiers = ['govt', 'trust', 'privateTier2', 'privateTier1'];
  const facilityTier = validTiers.includes(p.facilityTier) ? p.facilityTier : 'privateTier2';
  const validRooms = ['general', 'twin', 'private', 'deluxe'];
  const roomType = validRooms.includes(p.roomType) ? p.roomType : 'twin';
  const patientAge = Number.isFinite(Number(p.patientAge)) ? parseInt(p.patientAge, 10) : 45;
  const hasInsurance = p.hasInsurance !== undefined ? Boolean(p.hasInsurance) : true;
  const hasGovtScheme = p.hasGovtScheme !== undefined ? Boolean(p.hasGovtScheme) : false;
  const schemeId = String(p.schemeId || 'none').toLowerCase();
  const copayPercent = Number.isFinite(Number(p.copayPercent))
    ? Math.max(0, Math.min(50, parseInt(p.copayPercent, 10)))
    : (patientAge >= 60 ? 15 : 10);
  const consumablesCoverRider = Boolean(p.consumablesCoverRider);

  const tierCost = treatment.costs[facilityTier] || treatment.costs.privateTier2;

  let multiplier = 1.0;
  if (roomType === 'general') multiplier = 0.88;
  if (roomType === 'twin') multiplier = 1.0;
  if (roomType === 'private') multiplier = 1.22;
  if (roomType === 'deluxe') multiplier = 1.45;

  const minCost = Math.round(tierCost.min * multiplier);
  const typicalCost = Math.round(tierCost.typical * multiplier);
  const maxCost = Math.round(tierCost.max * multiplier);

  const bp = treatment.breakdownPercents;
  const breakdown = {
    consultation: Math.round(typicalCost * bp.consultation),
    diagnostics: Math.round(typicalCost * bp.diagnostics),
    procedure: Math.round(typicalCost * bp.procedure),
    medication: Math.round(typicalCost * bp.medication),
    facilityCharges: Math.round(typicalCost * bp.facilityCharges),
    followUp: Math.round(typicalCost * bp.followUp)
  };

  let schemeSupport = 0;
  let insuranceCoverage = 0;
  let outOfPocketTypical = 0;
  let consumablesCost = 0;
  let copayAmount = 0;
  let proportionatePenalty = 0;

  if (facilityTier === 'govt') {
    schemeSupport = typicalCost;
    outOfPocketTypical = 0;
  } else {
    const isGovtOrTrust = facilityTier === 'trust';
    const useScheme = hasGovtScheme && (schemeId === 'pmjay' || schemeId === 'aarogyasri');
    if (useScheme) {
      const pkg = schemeId === 'pmjay' ? treatment.pmjayPackage : treatment.aarogyasriPackage;
      schemeSupport = Math.round(Math.min(pkg.coverageAmount, typicalCost * (isGovtOrTrust ? 0.9 : 0.75)));
    }

    const remainderAfterScheme = Math.max(0, typicalCost - schemeSupport);

    if (hasInsurance && remainderAfterScheme > 0) {
      const hasRoomRentCap = Boolean(p.hasRoomRentCap) || roomType === 'deluxe';
      const dailyRoomCap = Number(p.dailyRoomCap) || 5000;
      const actualDailyRoomRate = Number(p.actualDailyRoomRate) || (roomType === 'deluxe' ? 8500 : roomType === 'private' ? 6000 : 4000);

      const calc = insuranceRules.calculateOutOfPocket({
        procedureCost: remainderAfterScheme,
        hasInsurance: true,
        sumInsured: Number(p.sumInsured) || 500000,
        hasRoomRentCap: hasRoomRentCap,
        dailyRoomCap: dailyRoomCap,
        actualDailyRoomRate: actualDailyRoomRate,
        copayPercent: copayPercent,
        hasGovtScheme: false,
        consumablesCoverRider: consumablesCoverRider
      });
      insuranceCoverage = calc.insuranceContribution;
      consumablesCost = calc.consumablesCost;
      copayAmount = calc.copayAmount;
      proportionatePenalty = calc.proportionatePenalty;
      outOfPocketTypical = calc.patientOOP;
    } else {
      outOfPocketTypical = remainderAfterScheme;
    }
  }

  const outOfPocketMin = Math.max(0, Math.round(outOfPocketTypical * 0.75));
  const outOfPocketMax = Math.round(outOfPocketTypical * 1.3);

  const insights = [];
  insights.push(
    'Procedure and implants make up about ' +
      Math.round(bp.procedure * 100) +
      '% (₹' +
      breakdown.procedure.toLocaleString('en-IN') +
      ') of the typical total.'
  );
  if (proportionatePenalty > 0) {
    insights.push(
      'Room rent exceeds the assumed policy cap, triggering an estimated proportionate deduction penalty of ₹' +
        proportionatePenalty.toLocaleString('en-IN') +
        '.'
    );
  }
  if (facilityTier === 'privateTier1') {
    insights.push(
      'Switching to a NABH Trust or Tier-2 private hospital typically lowers total cost substantially with strong accreditation.'
    );
  }
  if (hasGovtScheme && (schemeId === 'pmjay' || schemeId === 'aarogyasri')) {
    insights.push(
      'At empanelled govt/trust hospitals, ' + schemeId.toUpperCase() + ' packages can reduce out-of-pocket costs sharply.'
    );
  }

  return {
    treatment: {
      id: treatment.id,
      name: treatment.name,
      shortName: treatment.shortName,
      category: treatment.category,
      typicalStay: treatment.typicalStay,
      recoveryDays: treatment.recoveryDays,
      cghsRate: treatment.cghsRate,
      pmjayPackage: treatment.pmjayPackage,
      aarogyasriPackage: treatment.aarogyasriPackage
    },
    inputs: {
      facilityTier: facilityTier,
      roomType: roomType,
      patientAge: patientAge,
      hasInsurance: hasInsurance,
      copayPercent: copayPercent,
      hasGovtScheme: hasGovtScheme,
      schemeId: schemeId,
      consumablesCoverRider: consumablesCoverRider
    },
    costRange: { min: minCost, typical: typicalCost, max: maxCost },
    breakdown: breakdown,
    support: {
      schemeSupport: Math.round(schemeSupport),
      insuranceCoverage: Math.round(insuranceCoverage),
      consumablesCost: Math.round(consumablesCost),
      copayAmount: Math.round(copayAmount),
      proportionatePenalty: Math.round(proportionatePenalty),
      outOfPocketMin: outOfPocketMin,
      outOfPocketTypical: Math.round(outOfPocketTypical),
      outOfPocketMax: outOfPocketMax
    },
    insights: insights,
    disclaimer: 'Estimated range based on sample Indian healthcare benchmarks. Verify actual tariffs, scheme empanelment, and policy terms with the hospital and insurer.'
  };
}

function checkSchemeEligibility(answers) {
  const a = answers || {};
  const age = Number.isFinite(Number(a.age)) ? parseInt(a.age, 10) : 35;
  const annualIncome = Number.isFinite(Number(a.annualIncome)) ? parseInt(a.annualIncome, 10) : 200000;
  const state = String(a.state || 'Telangana').trim();
  const rationCard = String(a.rationCard || 'None').trim();
  const employment = String(a.employment || 'Private Firm / Self Employed').trim();

  const matched = [];
  const reviewNeeded = [];

  governmentSchemes.forEach(function (scheme) {
    let isEligible = false;
    let reason = '';

    if (scheme.id === 'pmjay') {
      if (age >= 70) {
        isEligible = true;
        reason = 'Universal senior citizen coverage (aged 70+ eligible regardless of income).';
      } else if (
        annualIncome <= 250000 ||
        /white|bpl|antyodaya|aay|nfsa|food security/i.test(rationCard)
      ) {
        isEligible = true;
        reason = 'Meets NFSA / BPL / low-income criterion (up to ₹5,00,000 family cover/year).';
      } else {
        reason = 'Income appears above ₹2.5L and no BPL/White/AAY ration card was specified.';
      }
    } else if (scheme.id === 'aarogyasri') {
      if (
        /telangana|andhra/i.test(state) &&
        (/white|food security|aarogyasri|bpl/i.test(rationCard) || annualIncome <= 250000)
      ) {
        isEligible = true;
        reason = 'Telangana/AP resident meeting Food Security / income criteria (up to ₹10,00,000 cover/year).';
      } else {
        reason = 'Applies to Telangana residents holding an active White Food Security / Aarogyasri card.';
      }
    } else if (scheme.id === 'cghs') {
      if (/central govt|central government|pensioner|defense|defence|autonomous/i.test(employment)) {
        isEligible = true;
        reason = 'Eligible via Central Government service or pensioner status.';
      } else {
        reason = 'Restricted to Central Government employees, pensioners, and dependents.';
      }
    } else if (scheme.id === 'esic') {
      if (
        /organized|organised|factory|esic|formal/i.test(employment) ||
        (annualIncome <= 252000 && !/self/i.test(employment))
      ) {
        isEligible = true;
        reason = 'Meets formal-sector wage threshold (<= ₹21,000/month, or ₹25,000 for PwD).';
      } else {
        reason = 'Applies to organized-sector employees earning up to ₹21,000/month with ESIC contribution.';
      }
    } else if (scheme.id === 'janaushadhi') {
      isEligible = true;
      reason = 'Universal access to generic medicines at 50–90% lower cost for all Indian citizens.';
    }

    const summary = {
      id: scheme.id,
      name: scheme.name,
      shortName: scheme.shortName,
      coverageLimit: scheme.coverageLimit,
      officialPortal: scheme.officialPortal,
      helpdesk: scheme.helpdesk,
      reason: reason
    };

    if (isEligible) {
      matched.push(summary);
    } else {
      reviewNeeded.push(summary);
    }
  });

  return {
    profile: { age: age, annualIncome: annualIncome, state: state, rationCard: rationCard, employment: employment },
    matchedCount: matched.length,
    matched: matched,
    reviewNeeded: reviewNeeded,
    disclaimer: 'Indicative eligibility check based on sample rules. Verify officially on beneficiary.nha.gov.in or the respective state portal.'
  };
}

function compareFacilities(facilityIds, treatmentId) {
  const ids = Array.isArray(facilityIds) ? facilityIds.slice(0, 5) : [];
  const normTreatment = treatmentId ? normalizeTreatmentId(treatmentId) : 'cataract-surgery';
  const costKey = getFacilityCostKey(normTreatment);
  const treatment = getTreatmentById(normTreatment);

  const items = ids.map(function (id) {
    const f = getCuratedFacilityById(id);
    if (f) {
      const proc = costKey && f.procedureCosts ? f.procedureCosts[costKey] : null;
      return {
        id: f.id,
        name: f.name,
        shortName: f.shortName,
        type: f.type,
        area: f.area,
        city: f.city,
        distanceKm: f.distanceKm,
        rating: f.rating,
        cashlessInsurance: f.cashlessInsurance,
        govtSchemes: f.govtSchemes,
        accreditation: f.accreditation,
        availableForTreatment: Boolean(proc),
        pricesVerified: true,
        estimate: proc
          ? {
              min: proc.min,
              typical: proc.typical,
              max: proc.max,
              oopEstimated: proc.oopEstimated,
              packageNote: proc.packageNote
            }
          : null
      };
    }

    const dirEntry = directoryIndex.find(function (e) { return e.record.id === id; });
    if (dirEntry) {
      return {
        id: dirEntry.record.id,
        name: dirEntry.record.name,
        area: dirEntry.record.area,
        city: dirEntry.record.city || dirEntry.record.district,
        state: dirEntry.record.state,
        careType: dirEntry.record.careType,
        emergency: dirEntry.record.emergency,
        phone: dirEntry.record.phone,
        pricesVerified: false,
        estimate: null,
        note: 'Government directory listing only — contact hospital directly for procedure availability and pricing.'
      };
    }

    return { id: id, found: false, note: 'Facility ID not found.' };
  });

  return {
    treatment: treatment ? { id: treatment.id, name: treatment.name, shortName: treatment.shortName } : null,
    facilities: items
  };
}

module.exports = {
  getStats: getStats,
  getMeta: getMeta,
  getTreatmentById: getTreatmentById,
  searchTreatments: searchTreatments,
  searchDirectoryHospitals: searchDirectoryHospitals,
  searchFacilities: searchFacilities,
  estimateOutOfPocket: estimateOutOfPocket,
  checkSchemeEligibility: checkSchemeEligibility,
  compareFacilities: compareFacilities
};
