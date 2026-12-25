'use strict';

// Human-in-the-loop importer for verified hospital quotes & official tariff rows.
// Usage:
//   node server/import-quotes.js                          (dry-run preview only)
//   node server/import-quotes.js path/to/quotes.csv       (dry-run preview)
//   node server/import-quotes.js path/to/quotes.csv --approve   (write verifiedQuotes.json after human review)
//
// Important: Always check terms of use before importing any external website or list.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'stitch_carecost_ai', 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'verifiedQuotes.json');
const DEFAULT_INPUT = path.join(DATA_DIR, 'verifiedQuotes.csv');

const VALID_PRICE_TYPES = new Set([
  'official_cap',
  'official_scheme_ref',
  'hospital_quoted',
  'user_bill_anonymized'
]);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function validateAndParseQuotes(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map(function (l) { return l.trim(); })
    .filter(function (l) { return l && !l.startsWith('#'); });

  if (lines.length < 2) {
    return { valid: [], rejected: [], error: 'No data rows found in CSV (only header/comments).' };
  }

  const headers = parseCsvLine(lines[0]);
  const requiredCols = ['facilityId', 'city', 'treatmentId', 'priceType', 'minInr', 'typicalInr', 'maxInr', 'sourceName', 'verifiedDate'];
  const missingCols = requiredCols.filter(function (c) { return headers.indexOf(c) === -1; });
  if (missingCols.length > 0) {
    return { valid: [], rejected: [], error: 'Missing required CSV columns: ' + missingCols.join(', ') };
  }

  const valid = [];
  const rejected = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach(function (h, idx) { row[h] = values[idx] !== undefined ? values[idx] : ''; });

    const errors = [];
    const minInr = Number(row.minInr);
    const typicalInr = Number(row.typicalInr);
    const maxInr = Number(row.maxInr);

    if (!row.facilityId) errors.push('missing facilityId');
    if (!row.city) errors.push('missing city');
    if (!row.treatmentId) errors.push('missing treatmentId');
    if (!VALID_PRICE_TYPES.has(row.priceType)) errors.push('invalid priceType (' + row.priceType + ')');
    if (!Number.isFinite(minInr) || !Number.isFinite(typicalInr) || !Number.isFinite(maxInr)) errors.push('invalid INR numbers');
    else if (minInr < 0 || minInr > typicalInr || typicalInr > maxInr) errors.push('must satisfy 0 <= minInr <= typicalInr <= maxInr');
    if (!row.sourceName) errors.push('missing sourceName');
    if (!DATE_RE.test(row.verifiedDate)) errors.push('verifiedDate must be YYYY-MM-DD');

    if (errors.length > 0) {
      rejected.push({ line: i + 1, facilityId: row.facilityId || '(blank)', reasons: errors });
      continue;
    }

    valid.push({
      facilityId: row.facilityId,
      facilityName: row.facilityName || row.facilityId,
      city: row.city,
      treatmentId: row.treatmentId,
      priceType: row.priceType,
      isSchemeReimbursementOnly: row.priceType === 'official_scheme_ref',
      minInr: Math.round(minInr),
      typicalInr: Math.round(typicalInr),
      maxInr: Math.round(maxInr),
      roomType: row.roomType || 'general',
      includesNote: row.includesNote || '',
      sourceName: row.sourceName,
      sourceUrl: row.sourceUrl || '',
      verifiedDate: row.verifiedDate,
      verifiedBy: row.verifiedBy || 'human-review'
    });
  }

  return { valid: valid, rejected: rejected, error: null };
}

function main() {
  const args = process.argv.slice(2);
  const approve = args.indexOf('--approve') !== -1;
  const fileArg = args.find(function (a) { return !a.startsWith('--'); });
  const inputPath = fileArg ? path.resolve(fileArg) : DEFAULT_INPUT;

  if (!fs.existsSync(inputPath)) {
    console.log('[import-quotes] File not found: ' + inputPath);
    console.log('[import-quotes] Copy stitch_carecost_ai/data/verifiedQuotes.example.csv to verifiedQuotes.csv, fill real verified rows, then re-run.');
    process.exit(1);
  }

  const csvText = fs.readFileSync(inputPath, 'utf8');
  const parsed = validateAndParseQuotes(csvText);

  if (parsed.error) {
    console.error('[import-quotes] ' + parsed.error);
    process.exit(1);
  }

  console.log('[import-quotes] Valid rows: ' + parsed.valid.length + ' | Rejected rows: ' + parsed.rejected.length);
  parsed.rejected.forEach(function (r) {
    console.log('  REJECTED line ' + r.line + ' (' + r.facilityId + '): ' + r.reasons.join('; '));
  });

  if (parsed.valid.length > 0) {
    console.log('[import-quotes] Preview:');
    parsed.valid.slice(0, 10).forEach(function (q) {
      console.log('  - ' + q.facilityId + ' | ' + q.treatmentId + ' | ' + q.priceType + ' | ₹' + q.minInr + '–₹' + q.maxInr + ' | ' + q.sourceName + ' (' + q.verifiedDate + ')');
    });
  }

  if (!approve) {
    console.log('[import-quotes] Dry run only — nothing written. Review above, then re-run with --approve to update verifiedQuotes.json.');
    return;
  }

  if (parsed.rejected.length > 0) {
    console.error('[import-quotes] Refusing to write while rejected rows remain. Fix them first.');
    process.exit(1);
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    note: 'Human-reviewed verified hospital quotes & official scheme references. Never mix official_scheme_ref with private cash quotes.',
    records: parsed.valid
  };
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2));
  console.log('[import-quotes] Wrote ' + parsed.valid.length + ' verified rows to ' + OUTPUT_PATH);
}

if (require.main === module) {
  main();
}

module.exports = { validateAndParseQuotes: validateAndParseQuotes };
