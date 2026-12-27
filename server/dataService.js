'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'stitch_carecost_ai', 'data');

const treatments = require(path.join(DATA_DIR, 'treatments.js'));
const curatedFacilities = require(path.join(DATA_DIR, 'facilities.js'));
const governmentSchemes = require(path.join(DATA_DIR, 'governmentSchemes.js'));
const insuranceRules = require(path.join(DATA_DIR, 'insurance.js'));
const officialTariffs = require(path.join(DATA_DIR, 'officialTariffs.js'));

// Load optional human-reviewed verifiedQuotes.json (created via: node server/import-quotes.js --approve)
let verifiedQuoteMap = new Map();
let verifiedSchemeRefMap = new Map();
let verifiedQuotesCount = 0;

(function loadVerifiedQuotes() {
  const quotesPath = path.join(DATA_DIR, 'verifiedQuotes.json');
  if (!fs.existsSync(quotesPath)) return;
  try {
    const payload = JSON.parse(fs.readFileSync(quotesPath, 'utf8'));
    const records = Array.isArray(payload.records) ? payload.records : [];
    for (let i = 0; i < records.length; i++) {
      const q = records[i];
      if (!q || !q.facilityId || !q.treatmentId) continue;
      const key = q.facilityId + '::' + q.treatmentId;
      if (q.priceType === 'official_scheme_ref' || q.isSchemeReimbursementOnly) {
        // Keep scheme reimbursement rates separate — NEVER overwrite private cash quotes
        verifiedSchemeRefMap.set(key, q);
      } else if (q.priceType === 'hospital_quoted' || q.priceType === 'user_bill_anonymized' || q.priceType === 'official_cap') {
        verifiedQuoteMap.set(key, q);
      }
      verifiedQuotesCount += 1;
    }
  } catch (err) {
    console.warn('[dataService] Failed to load verifiedQuotes.json:', err.message);
  }
})();

function getEffectiveProcedureCost(facility, treatmentId, costKey) {
  const normId = treatmentId || costKey;
  const quote = (facility && normId) ? (verifiedQuoteMap.get(facility.id + '::' + normId) || verifiedQuoteMap.get(facility.id + '::' + costKey)) : null;
  const schemeRef = (facility && normId) ? (verifiedSchemeRefMap.get(facility.id + '::' + normId) || verifiedSchemeRefMap.get(facility.id + '::' + costKey)) : null;
  const sample = (facility && facility.procedureCosts && costKey) ? facility.procedureCosts[costKey] : null;

  if (quote) {
    return {
      min: quote.minInr,
      typical: quote.typicalInr,
      max: quote.maxInr,
      oopEstimated: sample && typeof sample.oopEstimated === 'number' ? sample.oopEstimated : quote.typicalInr,
      packageNote: quote.includesNote || (sample && sample.packageNote) || '',
      priceType: quote.priceType,
      sourceName: quote.sourceName,
      sourceUrl: quote.sourceUrl || '',
      verifiedDate: quote.verifiedDate,
      isQuoteVerified: true,
      officialSchemeRef: schemeRef || null
    };
  }

  if (!sample) return null;
  return {
    min: sample.min,
    typical: sample.typical,
    max: sample.max,
    oopEstimated: sample.oopEstimated,
    packageNote: sample.packageNote,
    priceType: 'sample_benchmark',
    sourceName: 'CareCost curated sample benchmark',
    sourceUrl: '',
    verifiedDate: null,
    isQuoteVerified: false,
    officialSchemeRef: schemeRef || null
  };
}

// Load optional dropped-in full official PMBJP (Jan Aushadhi) catalog CSV/JSON if present
let janAushadhiCatalog = [];
let janAushadhiMode = 'verified_sample';

function parseSimpleCsv(text) {
  const rows = [];
  let row = [];
  let val = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') { val += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      row.push(val.trim());
      val = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(val.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      val = '';
    } else {
      val += ch;
    }
  }
  if (val || row.length > 0) { row.push(val.trim()); rows.push(row); }
  return rows;
}

(function loadJanAushadhiCatalog() {
  const jsonDropin = path.join(DATA_DIR, 'janAushadhiCatalog.json');
  const csvDropin = path.join(DATA_DIR, 'janAushadhiCatalog.csv');

  try {
    if (fs.existsSync(jsonDropin)) {
      const parsed = JSON.parse(fs.readFileSync(jsonDropin, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        janAushadhiCatalog = parsed.map(function (r) {
          const name = String(r.genericName || r['Generic Name'] || r.name || r.drugName || '').trim();
          const unit = String(r.unitSize || r['Unit Size'] || r.unit || r.packSize || '').trim();
          const group = String(r.therapeuticGroup || r['Group Name'] || r.group || r.category || '').trim();
          const rawMrp = Number(String(r.mrpInr || r.MRP || r.mrp || r.price || '').replace(/[^\d.]/g, ''));
          const code = String(r.drugCode || r['Drug Code'] || r.code || '').trim();
          return {
            drugCode: code || undefined,
            genericName: name,
            therapeuticGroup: group || 'Generic Medicine',
            unitSize: unit || 'Standard pack',
            mrpInr: Number.isFinite(rawMrp) && rawMrp > 0 ? rawMrp : null,
            mrpRange: Number.isFinite(rawMrp) && rawMrp > 0 ? ('₹' + rawMrp.toFixed(2)) : String(r.mrpRange || 'Verify at Kendra'),
            relatedTreatments: Array.isArray(r.relatedTreatments) ? r.relatedTreatments : [],
            _haystack: [name, group, code].join(' ').toLowerCase()
          };
        }).filter(function (x) { return x.genericName; });
        if (janAushadhiCatalog.length > 0) {
          janAushadhiMode = 'official_dropin_json';
          return;
        }
      }
    } else if (fs.existsSync(csvDropin)) {
      const rows = parseSimpleCsv(fs.readFileSync(csvDropin, 'utf8'));
      if (rows.length > 1) {
        const headers = rows[0].map(function (h) { return h.replace(/^\uFEFF/, '').toLowerCase(); });
        const findCol = function (patterns) {
          return headers.findIndex(function (h) { return patterns.some(function (p) { return h.includes(p); }); });
        };
        const nameIdx = findCol(['generic name', 'medicine', 'product', 'name']);
        const unitIdx = findCol(['unit size', 'unit', 'pack']);
        const grpIdx = findCol(['group', 'category', 'therapeutic']);
        const mrpIdx = findCol(['mrp', 'price']);
        const codeIdx = findCol(['drug code', 'code']);

        if (nameIdx !== -1) {
          janAushadhiCatalog = rows.slice(1).map(function (cols) {
            const name = String(cols[nameIdx] || '').trim();
            const unit = unitIdx !== -1 ? String(cols[unitIdx] || '').trim() : '';
            const group = grpIdx !== -1 ? String(cols[grpIdx] || '').trim() : '';
            const code = codeIdx !== -1 ? String(cols[codeIdx] || '').trim() : '';
            const rawMrp = mrpIdx !== -1 ? Number(String(cols[mrpIdx] || '').replace(/[^\d.]/g, '')) : NaN;
            return {
              drugCode: code || undefined,
              genericName: name,
              therapeuticGroup: group || 'Generic Medicine',
              unitSize: unit || 'Standard pack',
              mrpInr: Number.isFinite(rawMrp) && rawMrp > 0 ? rawMrp : null,
              mrpRange: Number.isFinite(rawMrp) && rawMrp > 0 ? ('₹' + rawMrp.toFixed(2)) : 'Verify at Kendra',
              relatedTreatments: [],
              _haystack: [name, group, code].join(' ').toLowerCase()
            };
          }).filter(function (x) { return x.genericName; });
          if (janAushadhiCatalog.length > 0) {
            janAushadhiMode = 'official_dropin_csv';
            return;
          }
        }
      }
    }
  } catch (err) {
    console.warn('[dataService] Failed to load Jan Aushadhi drop-in catalog:', err.message);
  }

  // Fallback to verified sample dataset from official pmbi.co.in references
  janAushadhiCatalog = officialTariffs.janAushadhiSample.map(function (item) {
    return Object.assign({}, item, {
      _haystack: [item.genericName, item.therapeuticGroup, (item.relatedTreatments || []).join(' ')].join(' ').toLowerCase()
    });
  });
  janAushadhiMode = 'verified_sample';
})();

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
          latitude: (typeof r.latitude === 'number' && Number.isFinite(r.latitude) && r.latitude >= 6 && r.latitude <= 38 && typeof r.longitude === 'number' && r.longitude >= 68 && r.longitude <= 98) ? r.latitude : null,
          longitude: (typeof r.longitude === 'number' && Number.isFinite(r.longitude) && r.longitude >= 68 && r.longitude <= 98 && typeof r.latitude === 'number' && r.latitude >= 6 && r.latitude <= 38) ? r.longitude : null,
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
  'laparoscopic-cholecystectomy': 'laparoscopic-cholecystectomy',
  'c-section': 'c-section-delivery',
  'c section': 'c-section-delivery',
  'caesarean': 'c-section-delivery',
  'cesarean': 'c-section-delivery',
  'lscs': 'c-section-delivery',
  'appendix': 'appendectomy',
  'appendectomy': 'appendectomy',
  'hernia': 'hernia-repair',
  'hernia repair': 'hernia-repair',
  'angiography': 'coronary-angiography',
  'cag': 'coronary-angiography',
  'coronary angiography': 'coronary-angiography',
  'kidney stone': 'kidney-stone-ursl',
  'ursl': 'kidney-stone-ursl',
  'rirs': 'kidney-stone-ursl',
  'lithotripsy': 'kidney-stone-ursl',
  'ct': 'ct-scan-chest',
  'ct scan': 'ct-scan-chest',
  'hrct': 'ct-scan-chest',
  'mri brain': 'mri-brain',
  'brain mri': 'mri-brain',
  'brainclot': 'mri-brain',
  'brain clot': 'mri-brain',
  'stroke': 'mri-brain',
  'cerebral clot': 'mri-brain',
  'hip': 'hip-replacement',
  'hip replacement': 'hip-replacement',
  'root canal': 'root-canal-crown',
  'rct': 'root-canal-crown',
  'dental': 'root-canal-crown',
  'hysterectomy': 'hysterectomy',
  'uterus removal': 'hysterectomy',
  'chemo': 'chemotherapy-cycle',
  'chemotherapy': 'chemotherapy-cycle'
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
    insuranceProviders: insuranceRules.providers.length,
    nppaCapGroups: Object.keys(officialTariffs.nppaCaps).length,
    janAushadhiItems: janAushadhiCatalog.length,
    janAushadhiMode: janAushadhiMode,
    verifiedQuotesCount: verifiedQuotesCount
  };
}

const PROVENANCE_TYPES = {
  official_cap: 'Official statutory ceiling price (e.g., NPPA DPCO 2013 — excludes GST)',
  official_scheme_ref: 'Government scheme reimbursement rate (CGHS / PM-JAY / Aarogyasri) — NOT private cash price',
  hospital_quoted: 'Written or verified phone quote collected directly from hospital with date',
  user_bill_anonymized: 'Consented, identity-removed patient bill showing real paid amount',
  sample_benchmark: 'Curated sample benchmark range — indicative only until hospital quote is verified',
  not_available: 'Directory listing only — price not available (never AI-guessed)'
};

function getMeta() {
  return {
    stats: getStats(),
    provenanceTypes: PROVENANCE_TYPES,
    focusScope: {
      primaryPilotCity: 'Hyderabad',
      note: 'Deepest benchmark focus is Hyderabad while national search covers 30,273 directory hospitals across 36 states/UTs with prices marked not available.'
    },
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
    const proc = costKey ? getEffectiveProcedureCost(f, treatmentId, costKey) : null;
    const isQuote = Boolean(proc && proc.isQuoteVerified);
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
      source: isQuote
        ? (proc.sourceName + ' (' + proc.priceType + ', verified ' + proc.verifiedDate + ')')
        : 'CareCost curated benchmark (sample data)',
      priceType: proc ? proc.priceType : 'sample_benchmark',
      verifiedDate: proc ? proc.verifiedDate : null,
      pricesVerified: true,
      isQuoteVerified: isQuote,
      officialSchemeRef: proc ? proc.officialSchemeRef : null,
      procedureEstimate: proc
        ? {
            treatmentId: treatmentId,
            min: proc.min,
            typical: proc.typical,
            max: proc.max,
            oopEstimated: proc.oopEstimated,
            packageNote: proc.packageNote,
            priceType: proc.priceType,
            sourceName: proc.sourceName,
            verifiedDate: proc.verifiedDate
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
    } else if (scheme.matchingRules && Array.isArray(scheme.matchingRules.states)) {
      const stateMatch = scheme.matchingRules.states.some(function (st) {
        return state.toLowerCase().indexOf(st.toLowerCase()) !== -1;
      });
      if (stateMatch) {
        const cap = scheme.matchingRules.maxIncome;
        if (scheme.matchingRules.residentUniversal || !cap || annualIncome <= cap || /white|bpl|antyodaya|aay|nfsa|food security/i.test(rationCard)) {
          isEligible = true;
          reason = state + ' resident matching indicative criteria (' + scheme.coverageLimit + '). Verify card status on ' + scheme.officialPortal + '.';
        } else {
          reason = 'Available in ' + scheme.matchingRules.states.join('/') + ' (typical income ceiling ₹' + cap.toLocaleString('en-IN') + ' — verify card rules).';
        }
      } else {
        reason = 'State-specific scheme for residents of ' + scheme.matchingRules.states.join(', ') + '.';
      }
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

// ── Full Treatment Journey, Transport Cost & Personalized Ranking Engine ───
const TRANSPORT_MODES = {
  bus: { id: 'bus', label: 'Public Bus / Metro', baseFare: 15, perKm: 2.5, minRoundTrip: 40, note: 'Estimated public transit fare for patient + attendant' },
  auto: { id: 'auto', label: 'Auto-Rickshaw', baseFare: 30, perKm: 14, minRoundTrip: 90, note: 'Standard metered/shared auto-rickshaw estimate' },
  cab: { id: 'cab', label: 'Cab / Ride-Share', baseFare: 50, perKm: 18, minRoundTrip: 160, note: 'Comfort ride estimate (recommended post-surgery)' },
  self: { id: 'self', label: 'Own Vehicle (Fuel)', baseFare: 0, perKm: 8, minRoundTrip: 50, note: 'Approximate fuel + parking estimate' },
  ambulance: { id: 'ambulance', label: 'Ambulance / Medical Transport', baseFare: 450, perKm: 28, minRoundTrip: 900, note: 'Non-emergency private ambulance estimate (108 is free in emergencies)' }
};

const TREATMENT_VISITS = {
  'cataract-surgery': 4,
  'knee-replacement': 5,
  'normal-delivery': 4,
  'hemodialysis': 10,
  'mri-knee': 2,
  'angioplasty': 4,
  'laparoscopic-cholecystectomy': 4,
  'c-section-delivery': 5,
  'appendectomy': 4,
  'hernia-repair': 4,
  'coronary-angiography': 3,
  'kidney-stone-ursl': 4,
  'ct-scan-chest': 1,
  'mri-brain': 2,
  'hip-replacement': 5,
  'root-canal-crown': 3,
  'hysterectomy': 4,
  'chemotherapy-cycle': 6
};

const RANKING_WEIGHTS = {
  bpl:         { affordability: 0.50, quality: 0.15, proximity: 0.15, protection: 0.20 },
  low_income:  { affordability: 0.45, quality: 0.18, proximity: 0.17, protection: 0.20 },
  middle:      { affordability: 0.35, quality: 0.28, proximity: 0.20, protection: 0.17 },
  comfortable: { affordability: 0.18, quality: 0.42, proximity: 0.25, protection: 0.15 }
};

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

const CITY_TIER_MULTIPLIERS = {
  metro: { label: 'Metro City (auto/cab benchmark)', mult: 1.0 },
  tier2: { label: 'Tier-2 / District Town', mult: 0.82 },
  rural: { label: 'Semi-Urban / Rural', mult: 0.68 }
};

function inferCityTier(city, explicitTier) {
  const e = String(explicitTier || '').toLowerCase();
  if (CITY_TIER_MULTIPLIERS[e]) return e;
  const c = String(city || '').toLowerCase();
  if (!c || /hyderabad|secunderabad|mumbai|delhi|new delhi|bengaluru|bangalore|chennai|kolkata|pune|ahmedabad|noida|gurugram|gurgaon/.test(c)) {
    return 'metro';
  }
  if (/village|rural|mandal|taluk|gram|tehsil|phc|chc/.test(c)) return 'rural';
  return 'tier2';
}

function estimateTransportCost(distanceKm, modeId, visits, isInpatient, options) {
  const opts = options || {};
  const mode = TRANSPORT_MODES[modeId] || TRANSPORT_MODES.auto;
  const dist = Number.isFinite(Number(distanceKm)) && Number(distanceKm) > 0 ? Number(distanceKm) : 5;
  const visitCount = Math.max(1, parseInt(visits, 10) || 3);
  const cityTier = inferCityTier(opts.city, opts.cityTier);
  const tierInfo = CITY_TIER_MULTIPLIERS[cityTier];
  const overrideFare = Number(opts.customPerVisitFare);
  const hasOverride = Number.isFinite(overrideFare) && overrideFare > 0;

  // Round-trip estimate per hospital visit (adjusted by city tier unless user overrides fare)
  const rawOneWay = (mode.baseFare + dist * mode.perKm) * tierInfo.mult;
  const oneWay = hasOverride ? Math.round(overrideFare / 2) : Math.round(rawOneWay);
  const perVisitRoundTrip = hasOverride
    ? Math.round(overrideFare)
    : Math.max(Math.round(mode.minRoundTrip * tierInfo.mult), oneWay * 2);
  const localTravelTotal = perVisitRoundTrip * visitCount;

  // Out-of-city attendant/stay buffer when hospital is > 30 km away for inpatient/multi-day care
  const attendantStayBuffer = dist > 30 && isInpatient ? 1800 : 0;

  return {
    mode: mode.id,
    modeLabel: mode.label,
    cityTier: cityTier,
    cityTierLabel: tierInfo.label,
    fareSource: hasOverride ? 'user custom round-trip fare' : ('indicative ' + cityTier + ' fare formula'),
    distanceKm: Math.round(dist * 10) / 10,
    visits: visitCount,
    oneWayFare: oneWay,
    perVisitRoundTrip: perVisitRoundTrip,
    localTravelTotal: localTravelTotal,
    attendantStayBuffer: attendantStayBuffer,
    totalTransportCost: localTravelTotal + attendantStayBuffer,
    note: (hasOverride ? 'Using your custom round-trip fare.' : mode.note + ' (' + tierInfo.label + ').') +
      (attendantStayBuffer > 0 ? ' + ₹1,800 out-of-city attendant/stay buffer.' : '')
  };
}

function inferFinancialTier(params) {
  const explicit = String(params.financialTier || '').toLowerCase();
  if (RANKING_WEIGHTS[explicit]) return explicit;
  const ration = String(params.rationCard || '');
  const income = Number(params.annualIncome);
  if (/bpl|antyodaya|aay/i.test(ration) || (Number.isFinite(income) && income > 0 && income <= 150000)) return 'bpl';
  if (/white|food security|aarogyasri/i.test(ration) || (Number.isFinite(income) && income > 0 && income <= 300000)) return 'low_income';
  if (Number.isFinite(income) && income >= 1200000) return 'comfortable';
  return 'middle';
}

function qualityScoreForFacility(f) {
  let score = 50;
  if (typeof f.rating === 'number' && Number.isFinite(f.rating)) {
    score = Math.round((Math.min(5, Math.max(1, f.rating)) / 5) * 80);
  }
  const acc = Array.isArray(f.accreditation) ? f.accreditation.join(' ').toLowerCase() : String(f.accreditation || '').toLowerCase();
  if (acc.includes('jci')) score += 20;
  else if (acc.includes('nabh')) score += 15;
  else if (acc.includes('nabl') || acc.includes('who') || acc.includes('teaching')) score += 10;
  return Math.min(100, score);
}

function buildCareJourneySteps(treatment, transport, hospitalSummary, treatmentOOP) {
  const rawSteps = Array.isArray(treatment.carePath) ? treatment.carePath : [];
  const totalVisits = transport.visits;
  const travelPerVisit = transport.perVisitRoundTrip;

  // Map carePath steps into an end-to-end journey including transport allocations
  let visitsAssigned = 0;
  let runningTotal = 0;

  const steps = rawSteps.map(function (s, idx) {
    // Allocate physical trips across steps that involve visiting a facility (exclude pure Home Care)
    const isHome = /home care|home rehab|home \/ clinic/i.test(String(s.facility || '')) && !/clinic/i.test(String(s.facility || ''));
    let travelCost = 0;
    if (!isHome && visitsAssigned < totalVisits) {
      travelCost = travelPerVisit;
      visitsAssigned += 1;
    }
    const baseStepCost = Number(s.cost) || 0;
    runningTotal += travelCost;
    return {
      step: s.step || idx + 1,
      title: s.title,
      duration: s.duration,
      facility: s.facility,
      support: s.support,
      indicativeStepFee: baseStepCost,
      travelCost: travelCost,
      hasTrip: travelCost > 0
    };
  });

  // If remaining dialysis/follow-up visits weren't yet attached to steps, append a travel line
  if (visitsAssigned < totalVisits) {
    const remaining = totalVisits - visitsAssigned;
    steps.push({
      step: steps.length + 1,
      title: 'Additional Treatment / Follow-Up Visits (' + remaining + 'x)',
      duration: 'During treatment cycle',
      facility: hospitalSummary.shortName || hospitalSummary.name,
      support: 'Plan return transport with attendant',
      indicativeStepFee: 0,
      travelCost: remaining * travelPerVisit,
      hasTrip: true
    });
  }

  return {
    steps: steps,
    estimatedTreatmentOOP: treatmentOOP,
    estimatedTransportTotal: transport.totalTransportCost,
    grandTotalJourneyCost: treatmentOOP !== null ? treatmentOOP + transport.totalTransportCost : null
  };
}

function planTreatmentJourney(params) {
  const p = params || {};
  const treatment = getTreatmentById(p.treatmentId || 'cataract-surgery');
  if (!treatment) {
    return {
      error: 'Unknown treatmentId. Use search_treatments first to find a valid treatment ID.',
      availableTreatmentIds: treatments.map(function (t) { return t.id; })
    };
  }

  const costKey = getFacilityCostKey(treatment.id);
  const modeId = TRANSPORT_MODES[String(p.transportMode || '').toLowerCase()]
    ? String(p.transportMode).toLowerCase()
    : 'auto';
  const visits = Number.isFinite(Number(p.visits)) && Number(p.visits) > 0
    ? Math.min(30, parseInt(p.visits, 10))
    : (TREATMENT_VISITS[treatment.id] || 4);
  const isInpatient = /inpatient/i.test(String(treatment.typicalStay || ''));

  const userLat = Number(p.latitude !== undefined ? p.latitude : p.lat);
  const userLng = Number(p.longitude !== undefined ? p.longitude : p.lng);
  const hasCoords = Number.isFinite(userLat) && Number.isFinite(userLng) && userLat >= -90 && userLat <= 90 && userLng >= -180 && userLng <= 180;

  const city = String(p.city || '').trim();
  const state = String(p.state || '').trim();
  const transportOpts = {
    city: city,
    cityTier: p.cityTier,
    customPerVisitFare: p.customPerVisitFare
  };
  const budgetRaw = Number(p.budget);
  const hasBudget = Number.isFinite(budgetRaw) && budgetRaw > 0;
  const budget = hasBudget ? Math.round(budgetRaw) : null;

  const financialTier = inferFinancialTier(p);
  const weights = RANKING_WEIGHTS[financialTier];
  const hasInsurance = Boolean(p.hasInsurance);
  const hasGovtScheme = Boolean(p.hasGovtScheme);
  const schemeId = String(p.schemeId || (financialTier === 'bpl' || financialTier === 'low_income' ? 'pmjay' : 'none')).toLowerCase();

  // 1) Evaluate curated cost-benchmarked metro hospitals (Hyderabad, Bengaluru, Mumbai, Pune, Chennai, New Delhi)
  let curatedCandidates = curatedFacilities.filter(function (f) {
    return f.procedureCosts && f.procedureCosts[costKey] !== null && f.procedureCosts[costKey] !== undefined;
  });

  if (hasCoords) {
    curatedCandidates = curatedCandidates.filter(function (f) {
      return haversineKm(userLat, userLng, f.lat, f.lng) <= 120;
    });
  } else if (city || state) {
    const cityL = city.toLowerCase();
    const stateL = state.toLowerCase();
    curatedCandidates = curatedCandidates.filter(function (f) {
      const fLoc = (f.city + ' ' + f.area).toLowerCase();
      const cityHit = !cityL || fLoc.includes(cityL) || (cityL === 'bangalore' && fLoc.includes('bengaluru')) || (cityL === 'delhi' && fLoc.includes('new delhi'));
      const stateHit = !stateL || fLoc.includes(stateL);
      return cityHit && stateHit;
    });
  } else {
    // Default overview stays scoped to Hyderabad when neither city nor GPS is provided
    curatedCandidates = curatedCandidates.filter(function (f) {
      return f.city.toLowerCase().includes('hyderabad');
    });
  }

  const scoredCurated = curatedCandidates.map(function (f) {
    const proc = getEffectiveProcedureCost(f, treatment.id, costKey);
    const distKm = hasCoords ? haversineKm(userLat, userLng, f.lat, f.lng) : f.distanceKm;
    const transport = estimateTransportCost(distKm, modeId, visits, isInpatient, transportOpts);

    // Adjust estimated treatment OOP based on facility tier & user coverage
    let treatmentOOP = proc.oopEstimated;
    if (f.pricingTier === 'govt' && (hasGovtScheme || financialTier === 'bpl' || financialTier === 'low_income')) {
      treatmentOOP = 0;
    } else if (hasGovtScheme && (schemeId === 'pmjay' || schemeId === 'aarogyasri') &&
      (f.govtSchemes.includes('PM-JAY') || f.govtSchemes.includes('Aarogyasri'))) {
      treatmentOOP = f.pricingTier === 'trust' ? Math.min(treatmentOOP, Math.round(proc.typical * 0.10)) : Math.min(treatmentOOP, Math.round(proc.typical * 0.20));
    } else if (!hasInsurance && !hasGovtScheme && f.pricingTier !== 'govt') {
      // Uninsured self-pay reflects realistic typical benchmark rather than insured OOP
      treatmentOOP = proc.typical;
    }

    const totalJourneyCost = treatmentOOP + transport.totalTransportCost;
    const qualityScore = qualityScoreForFacility(f);
    const proximityScore = Math.max(10, Math.min(100, Math.round(100 - distKm * 4.5)));

    let protectionScore = 25;
    if (f.govtSchemes.includes('PM-JAY') || f.govtSchemes.includes('Aarogyasri')) protectionScore += 45;
    if (f.cashlessInsurance) protectionScore += 30;
    protectionScore = Math.min(100, protectionScore);

    return {
      facility: f,
      proc: proc,
      distKm: distKm,
      transport: transport,
      treatmentOOP: treatmentOOP,
      totalJourneyCost: totalJourneyCost,
      qualityScore: qualityScore,
      proximityScore: proximityScore,
      protectionScore: protectionScore
    };
  });

  // Normalize affordability across candidates + budget fit
  const costs = scoredCurated.map(function (c) { return c.totalJourneyCost; });
  const minCost = costs.length ? Math.min.apply(null, costs) : 0;
  const maxCost = costs.length ? Math.max.apply(null, costs) : 1;

  const rankedCurated = scoredCurated.map(function (item) {
    let affordabilityScore = 100;
    if (maxCost > minCost) {
      affordabilityScore = Math.round(100 - ((item.totalJourneyCost - minCost) / (maxCost - minCost)) * 80);
    }

    let budgetStatus = 'no_budget_set';
    let budgetDelta = null;
    if (hasBudget) {
      budgetDelta = budget - item.totalJourneyCost;
      if (item.totalJourneyCost <= budget) {
        budgetStatus = 'within_budget';
        affordabilityScore = Math.min(100, affordabilityScore + 15);
      } else if (item.totalJourneyCost <= budget * 1.15) {
        budgetStatus = 'stretch';
        affordabilityScore = Math.max(10, affordabilityScore - 15);
      } else {
        budgetStatus = 'over_budget';
        affordabilityScore = Math.max(0, affordabilityScore - 35);
      }
    }

    const overallScore = Math.round(
      affordabilityScore * weights.affordability +
      item.qualityScore * weights.quality +
      item.proximityScore * weights.proximity +
      item.protectionScore * weights.protection
    );

    const reasons = [];
    if (item.totalJourneyCost === minCost) {
      reasons.push('Lowest total journey cost (treatment + ' + visits + ' ' + item.transport.modeLabel.toLowerCase() + ' round trips).');
    }
    if (budgetStatus === 'within_budget') {
      reasons.push('Fits inside your ₹' + budget.toLocaleString('en-IN') + ' budget with ₹' + budgetDelta.toLocaleString('en-IN') + ' buffer.');
    } else if (budgetStatus === 'stretch') {
      reasons.push('Slightly above budget by ₹' + Math.abs(budgetDelta).toLocaleString('en-IN') + ' — check govt scheme/negotiated ward.');
    } else if (budgetStatus === 'over_budget') {
      reasons.push('Exceeds your budget by ₹' + Math.abs(budgetDelta).toLocaleString('en-IN') + '.');
    }
    if (item.qualityScore >= 85) {
      reasons.push('High clinical quality (' + item.facility.rating + '★, ' + item.facility.accreditation.slice(0, 2).join('/') + ').');
    } else if (item.facility.pricingTier === 'trust') {
      reasons.push('Non-profit trust pricing with strong quality (' + item.facility.rating + '★).');
    }
    if (item.distKm <= 4.5) {
      reasons.push('Close by (' + item.distKm + ' km) — keeps travel fare to ₹' + item.transport.totalTransportCost.toLocaleString('en-IN') + ' across ' + visits + ' visits.');
    }
    if (item.facility.govtSchemes.length > 0) {
      reasons.push('Accepts ' + item.facility.govtSchemes.slice(0, 3).join(', ') + '.');
    }

    return {
      id: item.facility.id,
      name: item.facility.name,
      shortName: item.facility.shortName,
      type: item.facility.type,
      typeBadge: item.facility.typeBadge,
      pricingTier: item.facility.pricingTier,
      area: item.facility.area,
      city: item.facility.city,
      phone: item.facility.phone,
      rating: item.facility.rating,
      accreditation: item.facility.accreditation,
      govtSchemes: item.facility.govtSchemes,
      cashlessInsurance: item.facility.cashlessInsurance,
      lat: item.facility.lat,
      lng: item.facility.lng,
      distanceKm: item.distKm,
      pricesVerified: true,
      isQuoteVerified: Boolean(item.proc.isQuoteVerified),
      priceType: item.proc.priceType,
      sourceName: item.proc.sourceName,
      verifiedDate: item.proc.verifiedDate,
      officialSchemeRef: item.proc.officialSchemeRef || null,
      overallScore: overallScore,
      scores: {
        affordability: affordabilityScore,
        quality: item.qualityScore,
        proximity: item.proximityScore,
        protection: item.protectionScore
      },
      budgetStatus: budgetStatus,
      budgetDelta: budgetDelta,
      procedureCostRange: { min: item.proc.min, typical: item.proc.typical, max: item.proc.max },
      estimatedTreatmentOOP: item.treatmentOOP,
      transport: item.transport,
      totalJourneyCost: item.totalJourneyCost,
      packageNote: item.proc.packageNote,
      whyRecommended: reasons.slice(0, 4)
    };
  }).sort(function (a, b) { return b.overallScore - a.overallScore; });

  // 2) National government directory fallback (honest — distances + transport, pricesVerified: false)
  let directoryRecommendations = [];
  let directoryTotal = 0;
  if (rankedCurated.length === 0) {
    const dirRaw = searchDirectoryHospitals({
      city: city,
      state: state,
      specialty: treatment.category,
      limit: 60
    });
    const fallbackRaw = dirRaw.total > 0 ? dirRaw : searchDirectoryHospitals({ city: city, state: state, limit: 60 });
    directoryTotal = fallbackRaw.total;

    directoryRecommendations = fallbackRaw.results.map(function (h) {
      const distKm = (hasCoords && h.latitude !== null && h.longitude !== null)
        ? haversineKm(userLat, userLng, h.latitude, h.longitude)
        : null;
      const transport = estimateTransportCost(distKm !== null ? distKm : 6, modeId, visits, isInpatient, transportOpts);
      const isGovt = /govt|government|public|district|civil|medical college|esi|cghs|phc|chc/i.test(h.name + ' ' + h.careType + ' ' + h.category);

      return {
        id: h.id,
        name: h.name,
        shortName: h.name,
        type: h.careType || 'Hospital',
        typeBadge: isGovt ? 'Govt / Public (verify)' : 'Directory Listing',
        pricingTier: 'directory',
        area: h.area || h.address,
        city: h.city || h.district,
        state: h.state,
        phone: h.phone,
        accreditation: h.accreditation ? [h.accreditation] : [],
        lat: h.latitude,
        lng: h.longitude,
        distanceKm: distKm,
        pricesVerified: false,
        estimatedTreatmentOOP: null,
        transport: transport,
        totalJourneyCost: null,
        whyRecommended: [
          distKm !== null ? ('Approximately ' + distKm + ' km from your location.') : ('Located in ' + (h.city || h.district || h.state) + '.'),
          isGovt ? 'Public/government hospital — typically lower cost; confirm exact tariff & scheme desk.' : 'Confirm procedure tariff, cashless TPA, and PM-JAY/state scheme desk directly.',
          'Estimated travel across ' + visits + ' visits via ' + transport.modeLabel + ': ₹' + transport.totalTransportCost.toLocaleString('en-IN') + '.'
        ]
      };
    });

    if (hasCoords) {
      directoryRecommendations.sort(function (a, b) {
        const da = a.distanceKm === null ? 9999 : a.distanceKm;
        const db = b.distanceKm === null ? 9999 : b.distanceKm;
        return da - db;
      });
    }
    directoryRecommendations = directoryRecommendations.slice(0, 6);
  }

  const topChoice = rankedCurated[0] || directoryRecommendations[0] || null;
  const journeyTimeline = topChoice
    ? buildCareJourneySteps(treatment, topChoice.transport, topChoice, topChoice.estimatedTreatmentOOP)
    : null;

  // Indicative scheme check if financial profile was supplied
  const schemeSummary = checkSchemeEligibility({
    age: p.patientAge || p.age || 45,
    annualIncome: p.annualIncome || (financialTier === 'bpl' ? 120000 : financialTier === 'low_income' ? 220000 : 600000),
    state: state || 'Telangana',
    rationCard: p.rationCard || (financialTier === 'bpl' ? 'BPL' : financialTier === 'low_income' ? 'White Ration Card' : 'None'),
    employment: p.employment || 'Private Firm / Self Employed'
  });

  // Also return general tier benchmark so non-Hyderabad users still get cost transparency
  const tierEstimate = estimateOutOfPocket({
    treatmentId: treatment.id,
    facilityTier: financialTier === 'bpl' || financialTier === 'low_income' ? 'govt' : (financialTier === 'comfortable' ? 'privateTier1' : 'privateTier2'),
    patientAge: p.patientAge || p.age || 45,
    hasInsurance: hasInsurance,
    hasGovtScheme: hasGovtScheme || financialTier === 'bpl' || financialTier === 'low_income',
    schemeId: schemeId
  });

  return {
    treatment: {
      id: treatment.id,
      name: treatment.name,
      shortName: treatment.shortName,
      category: treatment.category,
      typicalStay: treatment.typicalStay,
      recoveryDays: treatment.recoveryDays,
      visitsEstimated: visits
    },
    profile: {
      financialTier: financialTier,
      budget: budget,
      hasInsurance: hasInsurance,
      hasGovtScheme: hasGovtScheme,
      schemeId: schemeId,
      locationLabel: hasCoords ? (userLat.toFixed(3) + ', ' + userLng.toFixed(3)) : (city || state || 'Hyderabad (curated default)'),
      rankingWeights: weights
    },
    transportMode: TRANSPORT_MODES[modeId],
    availableTransportModes: Object.values(TRANSPORT_MODES),
    dataMode: rankedCurated.length > 0 ? 'curated_ranked' : 'national_directory',
    recommendations: rankedCurated.length > 0 ? rankedCurated : directoryRecommendations,
    directoryTotalMatches: directoryTotal,
    tierBenchmark: tierEstimate.support,
    tierCostRange: tierEstimate.costRange,
    journeyTimeline: journeyTimeline,
    eligibleSchemes: schemeSummary.matched.map(function (s) {
      return { id: s.id, shortName: s.shortName, coverageLimit: s.coverageLimit };
    }),
    disclaimer: rankedCurated.length > 0
      ? 'Recommendations combine sample Hyderabad treatment benchmarks, indicative local transport fares, and weighted quality/proximity scores. Verify actual tariffs and scheme coverage directly with the hospital.'
      : 'Outside Hyderabad, hospitals come from the 30,273-hospital Indian government directory (pricesVerified=false). Verify procedure tariffs, scheme empanelment, and travel distance directly with the hospital.'
  };
}

function searchGenericMedicines(options) {
  const opts = options || {};
  const q = String(opts.q || opts.query || '').trim().toLowerCase();
  const normTid = opts.treatmentId ? normalizeTreatmentId(opts.treatmentId) : null;
  const limitRaw = parseInt(opts.limit, 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 40) : 12;

  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  let matches = janAushadhiCatalog.filter(function (item) {
    if (normTid && Array.isArray(item.relatedTreatments) && item.relatedTreatments.indexOf(normTid) !== -1) {
      if (tokens.length === 0) return true;
    }
    if (tokens.length > 0) {
      return tokens.every(function (t) { return item._haystack.includes(t); });
    }
    return !normTid;
  });

  // If user combined treatmentId + unmatched query tokens, fall back to token search across whole catalog
  if (matches.length === 0 && normTid && tokens.length > 0) {
    matches = janAushadhiCatalog.filter(function (item) {
      return tokens.every(function (t) { return item._haystack.includes(t); });
    });
  }

  return {
    catalogMode: janAushadhiMode,
    totalCatalogItems: janAushadhiCatalog.length,
    matchedCount: matches.length,
    source: officialTariffs.janAushadhiMeta.source,
    sourceUrl: officialTariffs.janAushadhiMeta.sourceUrl,
    portalUrl: officialTariffs.janAushadhiMeta.portalUrl,
    disclaimer: officialTariffs.janAushadhiMeta.disclaimer,
    results: matches.slice(0, limit).map(function (m) {
      return {
        drugCode: m.drugCode,
        genericName: m.genericName,
        therapeuticGroup: m.therapeuticGroup,
        unitSize: m.unitSize,
        mrpInr: m.mrpInr,
        mrpRange: m.mrpRange
      };
    })
  };
}

function lookupOfficialCapsAndGenerics(options) {
  const opts = options || {};
  const q = String(opts.query || opts.q || '').trim().toLowerCase();
  const normTid = opts.treatmentId ? normalizeTreatmentId(opts.treatmentId) : null;

  const nppaMatches = [];
  Object.keys(officialTariffs.nppaCaps).forEach(function (key) {
    const cap = officialTariffs.nppaCaps[key];
    const tidHit = normTid && cap.treatmentIds.indexOf(normTid) !== -1;
    const kwHit =
      (key === 'coronary-stents' && /stent|des|bms|angioplasty|ptca|cardiac|heart|nppa/.test(q)) ||
      (key === 'knee-implants' && /knee|implant|femoral|tibial|patella|cocr|titanium|oxzr|tkr|ortho|nppa/.test(q));
    if (tidHit || kwHit || (!q && !normTid)) {
      nppaMatches.push(cap);
    }
  });

  const pmjayMatches = [];
  Object.keys(officialTariffs.pmjayReferences).forEach(function (tid) {
    const ref = officialTariffs.pmjayReferences[tid];
    if (normTid === tid || (q && (tid.includes(q) || q.includes('pmjay') || q.includes('pm-jay') || q.includes('ayushman') || ref.scheme.toLowerCase().includes(q)))) {
      pmjayMatches.push(ref);
    }
  });

  // Search Jan Aushadhi generics using query tokens (split commas/and for multi-drug questions)
  let genericResults = [];
  let genericMeta = null;
  const subQueries = q
    ? q.split(/[,;&]|\band\b/i).map(function (s) { return s.replace(/\b(nppa|cap|ceiling|price|generic|jan|aushadhi|pmbjp|pmjay|pm-jay|for|after|the|of|in|what|is)\b/gi, ' ').trim(); }).filter(function (s) { return s.length >= 3; })
    : [];

  if (subQueries.length > 0) {
    const seen = new Set();
    subQueries.forEach(function (sq) {
      const r = searchGenericMedicines({ query: sq, limit: 6 });
      genericMeta = r;
      r.results.forEach(function (m) {
        if (!seen.has(m.genericName)) {
          seen.add(m.genericName);
          genericResults.push(m);
        }
      });
    });
  }

  if (genericResults.length === 0) {
    const fallback = searchGenericMedicines({ treatmentId: normTid || undefined, query: normTid ? '' : q, limit: 8 });
    genericMeta = fallback;
    genericResults = fallback.results;
  }

  return {
    query: q,
    treatmentId: normTid,
    nppaCeilingPrices: nppaMatches,
    pmjayPackageReferences: pmjayMatches,
    janAushadhiGenerics: {
      catalogMode: genericMeta ? genericMeta.catalogMode : janAushadhiMode,
      totalCatalogItems: janAushadhiCatalog.length,
      source: officialTariffs.janAushadhiMeta.source,
      sourceUrl: officialTariffs.janAushadhiMeta.sourceUrl,
      portalUrl: officialTariffs.janAushadhiMeta.portalUrl,
      basketSizeNote: officialTariffs.janAushadhiMeta.basketSizeNote,
      disclaimer: officialTariffs.janAushadhiMeta.disclaimer,
      results: genericResults.slice(0, 12)
    }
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
  compareFacilities: compareFacilities,
  planTreatmentJourney: planTreatmentJourney,
  estimateTransportCost: estimateTransportCost,
  searchGenericMedicines: searchGenericMedicines,
  lookupOfficialCapsAndGenerics: lookupOfficialCapsAndGenerics
};
