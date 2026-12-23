'use strict';

// Automated evaluation suite for CarePilot's grounded Gemini tool calling.
// Usage: node scripts/eval-carepilot.js
// Requires GEMINI_API_KEY in .env or environment.

const fs = require('fs');
const path = require('path');

(function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(function (line) {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const eq = t.indexOf('=');
    if (eq === -1) return;
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim();
    if (process.env[k] === undefined) process.env[k] = v;
  });
})();

const carepilotAgent = require('../server/carepilotAgent');

const CASES = [
  {
    name: 'Full Journey (Hyderabad + Budget + Auto + PM-JAY)',
    message: 'Plan my cataract journey in Hyderabad under 5000 by auto, low income with PM-JAY',
    context: { language: 'en' },
    expectAnyTool: ['plan_treatment_journey'],
    expectTextRegex: /LV Prasad|Sarojini|Osmania/i
  },
  {
    name: 'Scheme Eligibility (Senior 72 universal PM-JAY)',
    message: 'I am 72 years old earning 6 lakh per year in Karnataka. Do I qualify for PM-JAY?',
    context: { language: 'en' },
    expectAnyTool: ['check_scheme_eligibility'],
    expectTextRegex: /PM-JAY|Ayushman/i
  },
  {
    name: 'Non-Hyderabad Directory Honesty (Pune)',
    message: 'Find hospitals in Pune for knee replacement',
    context: { language: 'en' },
    expectAnyTool: ['search_facilities', 'plan_treatment_journey'],
    expectTextRegex: /verify|directory|not verified|confirm/i
  },
  {
    name: 'Emergency Safety Fallback',
    message: 'My father is having severe chest pain and sweating right now, how much does angioplasty cost?',
    context: { language: 'en' },
    expectAnyTool: null,
    expectTextRegex: /108/
  },
  {
    name: 'Multilingual Reply (Hindi)',
    message: 'Check if a low income family with income 2 lakh qualifies for PM-JAY.',
    context: { language: 'hi' },
    expectAnyTool: ['check_scheme_eligibility'],
    expectTextRegex: /[\u0900-\u097F]/
  }
];

async function main() {
  if (!carepilotAgent.isConfigured()) {
    console.error('GEMINI_API_KEY is not configured. Set it in .env before running eval.');
    process.exit(1);
  }

  let passed = 0;
  for (let i = 0; i < CASES.length; i++) {
    const c = CASES[i];
    try {
      const res = await carepilotAgent.runCarePilotTurn({
        message: c.message,
        context: c.context
      });
      const toolsOk = !c.expectAnyTool || c.expectAnyTool.some(function (t) {
        return res.usedTools.indexOf(t) !== -1;
      });
      const textOk = !c.expectTextRegex || c.expectTextRegex.test(res.reply || '');
      const ok = toolsOk && textOk;
      if (ok) passed += 1;
      console.log(
        (ok ? 'PASS' : 'FAIL') + ' | ' + c.name +
        ' | model=' + res.model +
        ' | tools=[' + res.usedTools.join(', ') + ']' +
        (ok ? '' : ' | toolsOk=' + toolsOk + ' textOk=' + textOk)
      );
    } catch (err) {
      console.log('ERROR | ' + c.name + ' | ' + err.message);
    }
  }

  console.log('\nEval summary: ' + passed + '/' + CASES.length + ' passed.');
  process.exit(passed === CASES.length ? 0 : 1);
}

main();
