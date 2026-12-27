'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');

// Minimal built-in .env loader (no extra dependency needed)
(function loadEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn('[server] Could not read .env:', err.message);
  }
})();

const dataService = require('./server/dataService');
const carepilotAgent = require('./server/carepilotAgent');
const routingService = require('./server/routingService');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 8080;
const STATIC_ROOT = path.join(__dirname, 'stitch_carecost_ai');

app.disable('x-powered-by');

// Simple per-IP in-memory rate limit for /api/carepilot routes (protects API key quota)
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 25;

function carepilotRateLimit(req, res, next) {
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > RATE_MAX_REQUESTS) {
    return res.status(429).json({
      error: 'Too many requests. Please wait a minute before asking CarePilot again.',
      code: 'RATE_LIMITED'
    });
  }
  next();
}

// Periodically prune stale rate-limit entries
setInterval(function () {
  const now = Date.now();
  for (const [ip, bucket] of rateBuckets.entries()) {
    if (now - bucket.start > RATE_WINDOW_MS * 2) rateBuckets.delete(ip);
  }
}, RATE_WINDOW_MS * 5).unref();

// ── Multimodal Bill / Prescription Analyzer (registered before 128kb parser)
app.post('/api/carepilot/analyze-doc', carepilotRateLimit, express.json({ limit: '7mb' }), async function (req, res) {
  const body = req.body || {};
  try {
    const result = await carepilotAgent.analyzeMedicalDocument({
      dataBase64: body.dataBase64,
      mimeType: body.mimeType,
      question: body.question,
      context: body.context
    });
    res.json(result);
  } catch (err) {
    const status = err.statusCode || (err.status && Number(err.status)) || 500;
    console.error('[api/carepilot/analyze-doc]', err.message);
    if (err.code === 'MISSING_API_KEY') {
      return res.status(503).json({
        error: 'CarePilot backend is running, but GEMINI_API_KEY is not set yet. Set GEMINI_API_KEY in your .env file (or Cloud Run environment variables) and restart.',
        code: 'MISSING_API_KEY'
      });
    }
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: err.code === 'INVALID_FILE_TYPE' || err.code === 'EMPTY_FILE' || err.code === 'FILE_TOO_LARGE'
        ? err.message
        : 'CarePilot could not analyze that document right now. Please try a clearer image or try again.',
      code: err.code || 'GEMINI_DOC_ERROR'
    });
  }
});

// Tight default JSON body limit for all remaining endpoints
app.use(express.json({ limit: '128kb' }));

// ── Health & metadata ─────────────────────────────────────────────────────
app.get('/api/health', function (req, res) {
  res.json({
    status: 'ok',
    service: 'carecostai-carepilot',
    geminiConfigured: carepilotAgent.isConfigured(),
    model: carepilotAgent.getModelName(),
    stats: dataService.getStats()
  });
});

app.get('/api/meta', function (req, res) {
  res.json(dataService.getMeta());
});

// ── National hospital directory search (30,273 records in memory) ─────────
app.get('/api/hospitals/search', function (req, res) {
  const result = dataService.searchDirectoryHospitals({
    q: req.query.q,
    state: req.query.state,
    city: req.query.city,
    specialty: req.query.specialty,
    pincode: req.query.pincode,
    emergency: req.query.emergency,
    limit: req.query.limit,
    offset: req.query.offset
  });
  res.json(result);
});

// ── Curated facility & treatment search ───────────────────────────────────
app.get('/api/facilities/search', function (req, res) {
  const result = dataService.searchFacilities({
    treatmentId: req.query.treatmentId,
    query: req.query.q,
    city: req.query.city,
    state: req.query.state,
    pricingTier: req.query.pricingTier,
    maxDistanceKm: req.query.maxDistanceKm,
    maxOOP: req.query.maxOOP,
    pmjayOnly: req.query.pmjayOnly === 'true',
    cashlessOnly: req.query.cashlessOnly === 'true',
    emergencyOnly: req.query.emergency === 'true',
    includeDirectory: req.query.includeDirectory !== 'false',
    limit: req.query.limit
  });
  res.json(result);
});

app.get('/api/treatments/search', function (req, res) {
  res.json({ treatments: dataService.searchTreatments(req.query.q) });
});

// ── Official NPPA Price Caps, PM-JAY References & Jan Aushadhi Generics ───
app.get('/api/tariffs/official', function (req, res) {
  res.json(dataService.lookupOfficialCapsAndGenerics({
    query: req.query.q,
    treatmentId: req.query.treatmentId
  }));
});

app.get('/api/medicines/search', function (req, res) {
  res.json(dataService.searchGenericMedicines({
    q: req.query.q,
    treatmentId: req.query.treatmentId,
    limit: req.query.limit
  }));
});

// ── Deterministic cost & eligibility APIs ─────────────────────────────────
app.post('/api/estimate', function (req, res) {
  const result = dataService.estimateOutOfPocket(req.body || {});
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

app.post('/api/eligibility', function (req, res) {
  res.json(dataService.checkSchemeEligibility(req.body || {}));
});

app.post('/api/compare', function (req, res) {
  const body = req.body || {};
  if (!Array.isArray(body.facilityIds) || body.facilityIds.length === 0) {
    return res.status(400).json({ error: 'facilityIds must be a non-empty array.' });
  }
  res.json(dataService.compareFacilities(body.facilityIds, body.treatmentId));
});

// ── Full Treatment Journey, Transport Cost & Best-Affordable-Nearest Ranker
app.post('/api/journey', async function (req, res) {
  const body = req.body || {};
  const result = dataService.planTreatmentJourney(body);
  if (result.error) return res.status(400).json(result);

  const lat = Number(body.latitude !== undefined ? body.latitude : body.lat);
  const lng = Number(body.longitude !== undefined ? body.longitude : body.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    await routingService.enrichJourneyWithRoadRoutes(
      result,
      { latitude: lat, longitude: lng },
      dataService.estimateTransportCost
    );
  }
  res.json(result);
});

// ── Real Gemini API CarePilot Agent ───────────────────────────────────────
app.post('/api/carepilot', carepilotRateLimit, async function (req, res) {
  const body = req.body || {};
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!message) {
    return res.status(400).json({ error: 'Please enter a message for CarePilot.', code: 'EMPTY_MESSAGE' });
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: 'Message is too long (max 2000 characters).', code: 'MESSAGE_TOO_LONG' });
  }

  try {
    const result = await carepilotAgent.runCarePilotTurn({
      message: message,
      history: body.history,
      context: body.context
    });
    res.json(result);
  } catch (err) {
    const status = err.statusCode || (err.status && Number(err.status)) || 500;
    console.error('[api/carepilot]', err.message);
    if (err.code === 'MISSING_API_KEY') {
      return res.status(503).json({
        error: 'CarePilot backend is running, but GEMINI_API_KEY is not set yet. Set GEMINI_API_KEY in your .env file (or Cloud Run environment variables) and restart.',
        code: 'MISSING_API_KEY'
      });
    }
    // Graceful non-AI deterministic fallback when all Gemini models fail / hit quota
    try {
      const fallback = carepilotAgent.buildDeterministicFallback(message, body.context);
      return res.status(200).json(fallback);
    } catch (fbErr) {
      console.error('[api/carepilot fallback]', fbErr.message);
      const isBusy = status === 503 || status === 429 || /UNAVAILABLE|high demand|RESOURCE_EXHAUSTED/i.test(err.message || '');
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: isBusy
          ? 'Gemini is temporarily busy right now. Please tap send again in a few seconds.'
          : 'CarePilot could not reach Gemini right now. Please try again in a moment.',
        code: isBusy ? 'GEMINI_BUSY' : 'GEMINI_ERROR'
      });
    }
  }
});

// ── Static frontend (existing CareCostAI HTML/JS/assets) ──────────────────
app.get('/', function (req, res) {
  res.redirect(302, '/carecost_ai_home_dashboard/code.html');
});

app.use(express.static(STATIC_ROOT, {
  extensions: ['html'],
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0
}));

// JSON 404 for unknown API paths
app.use('/api', function (req, res) {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.listen(PORT, '0.0.0.0', function () {
  const stats = dataService.getStats();
  console.log(
    '[CareCostAI] Server listening on http://localhost:' + PORT +
    ' | curated=' + stats.curatedFacilities +
    ' | directory=' + stats.directoryHospitals +
    ' (' + stats.statesCovered + ' states)' +
    ' | gemini=' + (carepilotAgent.isConfigured() ? carepilotAgent.getModelName() : 'NOT CONFIGURED')
  );
});
