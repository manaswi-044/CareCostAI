// CarePilot — Floating Gemini-Powered AI Chat Widget for CareCost AI
// Calls POST /api/carepilot (backend Gemini API with tool calling).
// Self-contained: injects its own styles and DOM following DESIGN.md tokens.

(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var STORAGE_KEY = 'carepilot_session_v1';
  var LANG_KEY = 'carecost_lang';
  var MAX_STORED_MESSAGES = 20;

  var TOOL_LABELS = {
    search_treatments: 'Treatments',
    search_facilities: 'Facilities',
    estimate_out_of_pocket: 'Cost Estimate',
    check_scheme_eligibility: 'Govt Schemes',
    compare_facilities: 'Comparison',
    plan_treatment_journey: 'Journey Plan',
    lookup_official_caps_and_generics: 'Official Caps',
    analyze_document: 'Bill Explainer'
  };

  var MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
  var ALLOWED_UPLOAD_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  var STARTER_PROMPTS = [
    'Plan my cataract journey in Hyderabad under ₹5,000 by auto',
    'Best affordable knee replacement for low-income family',
    'Do I qualify for PM-JAY? Age 68, income ₹2 lakh',
    'Find hospitals in Pune with travel estimate'
  ];

  function initCarePilot() {
    if (document.getElementById('carepilot-root')) return; // prevent double-init

    // ── Design-system tokens (from DESIGN.md) ─────────────────────────────
    var COLORS = {
      primary:            '#006194',
      primaryDark:        '#004b73',
      onPrimary:          '#ffffff',
      surface:            '#f7f9ff',
      surfaceLow:         '#edf4ff',
      surfaceHigh:        '#d8eaff',
      onSurface:          '#061d2f',
      onSurfaceVar:       '#3f4850',
      outline:            '#707881',
      outlineVar:         '#bfc7d2',
      secondary:          '#006a61',
      secondaryContainer: '#e6f7f4',
      error:              '#ba1a1a',
      errorContainer:     '#ffdad6'
    };

    // ── Inject styles ─────────────────────────────────────────────────────
    var style = document.createElement('style');
    style.id = 'carepilot-styles';
    style.textContent = [
      /* --- FAB --- */
      '#carepilot-fab {',
      '  position: fixed; bottom: calc(96px + env(safe-area-inset-bottom, 0px)); right: 16px; z-index: 48;',
      '  width: 56px; height: 56px; border-radius: 9999px;',
      '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
      '  border: none; cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '  box-shadow: 0 12px 28px -6px rgba(15,37,55,0.18), 0 4px 10px -2px rgba(15,37,55,0.08);',
      '  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;',
      '}',
      '#carepilot-fab:hover { background: ' + COLORS.primaryDark + '; transform: scale(1.06); box-shadow: 0 16px 32px -6px rgba(15,37,55,0.22), 0 6px 14px -2px rgba(15,37,55,0.1); }',
      '#carepilot-fab:active { transform: scale(0.95); }',
      '#carepilot-fab:focus-visible { outline: 3px solid rgba(0,97,148,0.35); outline-offset: 2px; }',
      '#carepilot-fab .cp-icon { font-size: 26px; transition: transform 0.25s ease; line-height: 1; }',
      '#carepilot-fab.cp-open .cp-icon { transform: rotate(90deg); }',

      /* --- Status dot on FAB --- */
      '#carepilot-fab .cp-dot {',
      '  position: absolute; top: 8px; right: 8px; width: 10px; height: 10px;',
      '  border-radius: 9999px; background: ' + COLORS.secondary + ';',
      '  border: 2px solid ' + COLORS.onPrimary + ';',
      '  transition: opacity 0.2s ease;',
      '}',
      '#carepilot-fab.cp-open .cp-dot { opacity: 0; }',

      /* --- Panel --- */
      '#carepilot-panel {',
      '  position: fixed; bottom: calc(164px + env(safe-area-inset-bottom, 0px)); right: 16px; z-index: 55;',
      '  width: 380px; max-width: calc(100vw - 32px);',
      '  height: min(560px, calc(100vh - 230px));',
      '  height: min(560px, calc(100dvh - 230px));',
      '  border-radius: 16px; overflow: hidden;',
      '  background: ' + COLORS.surface + ';',
      '  border: 1px solid ' + COLORS.outlineVar + ';',
      '  box-shadow: 0 12px 28px -6px rgba(15,37,55,0.18), 0 4px 10px -2px rgba(15,37,55,0.08);',
      '  display: flex; flex-direction: column;',
      '  transform: translateY(16px) scale(0.95); opacity: 0; pointer-events: none; visibility: hidden;',
      '  transition: transform 0.25s cubic-bezier(0.4,0,0.2,1), opacity 0.2s ease, visibility 0.2s ease;',
      '}',
      '#carepilot-panel.cp-visible {',
      '  transform: translateY(0) scale(1); opacity: 1; pointer-events: auto; visibility: visible;',
      '}',

      /* --- Header --- */
      '#carepilot-header {',
      '  display: flex; align-items: center; gap: 10px; padding: 12px 14px;',
      '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
      '  flex-shrink: 0;',
      '}',
      '#carepilot-header .cp-avatar {',
      '  width: 34px; height: 34px; border-radius: 9999px; flex-shrink: 0;',
      '  background: rgba(255,255,255,0.18); display: flex; align-items: center; justify-content: center;',
      '}',
      '#carepilot-header .cp-title-wrap { min-width: 0; }',
      '#carepilot-header .cp-title { font-family: "Plus Jakarta Sans", sans-serif; font-weight: 700; font-size: 16px; line-height: 20px; }',
      '#carepilot-header .cp-subtitle { font-family: Inter, sans-serif; font-weight: 500; font-size: 11px; line-height: 15px; opacity: 0.9; }',
      '#carepilot-header .cp-hdr-actions { margin-left: auto; display: flex; align-items: center; gap: 2px; }',
      '#carepilot-header .cp-hdr-btn {',
      '  background: none; border: none; color: ' + COLORS.onPrimary + ';',
      '  cursor: pointer; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;',
      '  border-radius: 9999px; transition: background 0.15s ease;',
      '}',
      '#carepilot-header .cp-hdr-btn:hover { background: rgba(255,255,255,0.18); }',
      '#carepilot-header .cp-hdr-btn:focus-visible { outline: 2px solid #ffffff; outline-offset: 1px; }',
      '#carepilot-header .cp-lang-btn {',
      '  background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.3);',
      '  color: ' + COLORS.onPrimary + '; border-radius: 9999px; cursor: pointer;',
      '  padding: 3px 8px; font-family: Inter, sans-serif; font-size: 11px; font-weight: 700;',
      '  margin-right: 2px; transition: background 0.15s ease;',
      '}',
      '#carepilot-header .cp-lang-btn:hover { background: rgba(255,255,255,0.28); }',

      /* --- Messages area --- */
      '#carepilot-messages {',
      '  flex: 1 1 auto; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px;',
      '  min-height: 180px;',
      '}',
      '#carepilot-messages::-webkit-scrollbar { width: 5px; display: block; }',
      '#carepilot-messages::-webkit-scrollbar-thumb { background: ' + COLORS.outlineVar + '; border-radius: 9999px; }',

      /* --- Bubble --- */
      '.cp-msg-group { display: flex; flex-direction: column; gap: 6px; max-width: 90%; }',
      '.cp-msg-group.cp-group-bot { align-self: flex-start; }',
      '.cp-msg-group.cp-group-user { align-self: flex-end; align-items: flex-end; }',
      '.cp-bubble {',
      '  padding: 10px 13px; border-radius: 14px;',
      '  font-family: Inter, sans-serif; font-size: 13.5px; line-height: 19.5px; font-weight: 400;',
      '  color: ' + COLORS.onSurface + '; word-break: break-word;',
      '}',
      '.cp-bubble.cp-bot {',
      '  background: ' + COLORS.surfaceLow + ';',
      '  border: 1px solid ' + COLORS.surfaceHigh + ';',
      '  border-bottom-left-radius: 4px;',
      '}',
      '.cp-bubble.cp-error {',
      '  background: ' + COLORS.errorContainer + ';',
      '  border: 1px solid rgba(186,26,26,0.22);',
      '  color: #690005;',
      '  border-bottom-left-radius: 4px;',
      '}',
      '.cp-bubble.cp-user {',
      '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
      '  border-bottom-right-radius: 4px;',
      '}',
      '.cp-bubble strong { font-weight: 700; }',
      '.cp-bubble .cp-heading { font-family: "Plus Jakarta Sans", sans-serif; font-weight: 700; color: ' + COLORS.onSurface + '; font-size: 13.5px; margin-top: 6px; margin-bottom: 2px; }',
      '.cp-bubble .cp-heading:first-child { margin-top: 0; }',
      '.cp-bubble .cp-hr { border: none; border-top: 1px solid ' + COLORS.outlineVar + '; margin: 6px 0; opacity: 0.6; }',
      '.cp-bubble .cp-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; background: rgba(0,97,148,0.09); color: ' + COLORS.primaryDark + '; padding: 1px 4px; border-radius: 4px; }',
      '.cp-bubble .cp-link { color: ' + COLORS.primary + '; text-decoration: underline; font-weight: 600; }',
      '.cp-bubble .cp-table-wrap { overflow-x: auto; margin: 6px 0; border-radius: 8px; border: 1px solid ' + COLORS.outlineVar + '; background: #ffffff; }',
      '.cp-bubble table.cp-table { width: 100%; border-collapse: collapse; font-size: 11.5px; line-height: 15px; }',
      '.cp-bubble table.cp-table th { background: ' + COLORS.surfaceHigh + '; color: ' + COLORS.onSurface + '; font-weight: 700; text-align: left; padding: 5px 7px; border-bottom: 1px solid ' + COLORS.outlineVar + '; white-space: nowrap; }',
      '.cp-bubble table.cp-table td { padding: 4px 7px; border-bottom: 1px solid rgba(191,199,210,0.45); vertical-align: top; }',
      '.cp-bubble table.cp-table tr:last-child td { border-bottom: none; }',
      '.cp-bubble .cp-bullet { display: flex; gap: 6px; margin-top: 2px; }',
      '.cp-bubble .cp-bullet-dot { color: ' + COLORS.primary + '; font-weight: 700; flex-shrink: 0; }',
      '.cp-bubble .cp-time {',
      '  display: block; margin-top: 5px; font-size: 10.5px; opacity: 0.6; font-weight: 500;',
      '}',

      /* --- Tool badges --- */
      '.cp-tools { display: flex; flex-wrap: wrap; gap: 4px; }',
      '.cp-tool-badge {',
      '  display: inline-flex; align-items: center; gap: 3px;',
      '  padding: 2px 7px; border-radius: 9999px;',
      '  background: ' + COLORS.secondaryContainer + '; color: ' + COLORS.secondary + ';',
      '  border: 1px solid rgba(0,106,97,0.18);',
      '  font-family: Inter, sans-serif; font-size: 10.5px; font-weight: 600;',
      '}',

      /* --- Navigation action buttons --- */
      '.cp-actions { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.cp-action-btn {',
      '  display: inline-flex; align-items: center; gap: 4px;',
      '  padding: 6px 10px; border-radius: 8px; text-decoration: none;',
      '  background: #ffffff; color: ' + COLORS.primary + ';',
      '  border: 1px solid rgba(0,97,148,0.28);',
      '  font-family: Inter, sans-serif; font-size: 11.5px; font-weight: 600;',
      '  transition: background 0.15s ease, border-color 0.15s ease;',
      '}',
      '.cp-action-btn:hover { background: ' + COLORS.surfaceLow + '; border-color: ' + COLORS.primary + '; }',

      /* --- Starter chips --- */
      '.cp-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }',
      '.cp-chip {',
      '  padding: 6px 10px; border-radius: 9999px; cursor: pointer;',
      '  background: #ffffff; color: ' + COLORS.onSurface + ';',
      '  border: 1px solid ' + COLORS.outlineVar + ';',
      '  font-family: Inter, sans-serif; font-size: 11.5px; font-weight: 500; text-align: left;',
      '  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;',
      '}',
      '.cp-chip:hover { background: ' + COLORS.surfaceLow + '; border-color: ' + COLORS.primary + '; color: ' + COLORS.primary + '; }',

      /* --- Attachment preview & consent banner --- */
      '#carepilot-consent-bar {',
      '  display: none; flex-direction: column; gap: 6px; padding: 10px 12px;',
      '  background: #fffbeb; border-top: 1px solid #fde68a; border-bottom: 1px solid #fde68a;',
      '  font-family: Inter, sans-serif; font-size: 11.5px; line-height: 16px; color: #78350f;',
      '  flex-shrink: 0;',
      '}',
      '#carepilot-consent-bar.cp-show { display: flex; }',
      '.cp-consent-actions { display: flex; gap: 6px; justify-content: flex-end; }',
      '.cp-consent-btn {',
      '  padding: 5px 10px; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer;',
      '  border: 1px solid #d97706; background: #ffffff; color: #92400e;',
      '}',
      '.cp-consent-btn.cp-accept { background: ' + COLORS.primary + '; border-color: ' + COLORS.primary + '; color: #ffffff; }',
      '#carepilot-attach-bar {',
      '  display: none; align-items: center; gap: 6px; padding: 6px 12px 0;',
      '  background: ' + COLORS.surface + '; flex-shrink: 0;',
      '}',
      '#carepilot-attach-bar.cp-has-file { display: flex; }',
      '.cp-attach-pill {',
      '  display: inline-flex; align-items: center; gap: 6px; max-width: 100%;',
      '  padding: 4px 8px; border-radius: 9999px;',
      '  background: ' + COLORS.surfaceLow + '; border: 1px solid ' + COLORS.outlineVar + ';',
      '  font-family: Inter, sans-serif; font-size: 11.5px; color: ' + COLORS.onSurface + ';',
      '}',
      '.cp-attach-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px; }',
      '.cp-attach-remove {',
      '  background: none; border: none; color: ' + COLORS.onSurfaceVar + '; cursor: pointer;',
      '  padding: 0; display: flex; align-items: center; justify-content: center;',
      '}',
      '.cp-attach-remove:hover { color: ' + COLORS.error + '; }',
      '#carepilot-attach-btn {',
      '  width: 38px; height: 42px; border-radius: 8px; border: 1.5px solid ' + COLORS.outlineVar + ';',
      '  background: #ffffff; color: ' + COLORS.onSurfaceVar + ';',
      '  cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '  flex-shrink: 0; transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;',
      '}',
      '#carepilot-attach-btn:hover:not(:disabled) { border-color: ' + COLORS.primary + '; color: ' + COLORS.primary + '; background: ' + COLORS.surfaceLow + '; }',
      '#carepilot-attach-btn:disabled { opacity: 0.45; cursor: default; }',
      '#carepilot-mic-btn {',
      '  width: 38px; height: 42px; border-radius: 8px; border: 1.5px solid ' + COLORS.outlineVar + ';',
      '  background: #ffffff; color: ' + COLORS.onSurfaceVar + ';',
      '  cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '  flex-shrink: 0; transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;',
      '}',
      '#carepilot-mic-btn:hover:not(:disabled) { border-color: ' + COLORS.primary + '; color: ' + COLORS.primary + '; background: ' + COLORS.surfaceLow + '; }',
      '#carepilot-mic-btn.cp-listening { background: ' + COLORS.errorContainer + '; border-color: ' + COLORS.error + '; color: ' + COLORS.error + '; animation: cpPulse 1.1s infinite ease-in-out; }',
      '#carepilot-mic-btn:disabled { opacity: 0.45; cursor: default; }',
      '@keyframes cpPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }',
      '.cp-meta-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 5px; }',
      '.cp-meta-row .cp-time { margin-top: 0; }',
      '.cp-speak-btn { background: none; border: none; padding: 0 2px; cursor: pointer; color: ' + COLORS.onSurfaceVar + '; opacity: 0.65; display: inline-flex; align-items: center; }',
      '.cp-speak-btn:hover { opacity: 1; color: ' + COLORS.primary + '; }',

      /* --- Input bar --- */
      '#carepilot-inputbar {',
      '  display: flex; align-items: center; gap: 8px; padding: 10px 12px;',
      '  border-top: 1px solid ' + COLORS.outlineVar + '; flex-shrink: 0;',
      '  background: ' + COLORS.surface + ';',
      '}',
      '#carepilot-input {',
      '  flex: 1 1 0%; height: 42px; padding: 0 12px; border-radius: 8px;',
      '  border: 1.5px solid ' + COLORS.outlineVar + '; background: #ffffff;',
      '  font-family: Inter, sans-serif; font-size: 13.5px; color: ' + COLORS.onSurface + ';',
      '  outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease;',
      '}',
      '#carepilot-input::placeholder { color: ' + COLORS.outline + '; }',
      '#carepilot-input:focus { border-color: ' + COLORS.primary + '; box-shadow: 0 0 0 3px rgba(0,97,148,0.14); }',
      '#carepilot-input:disabled { background: ' + COLORS.surfaceLow + '; opacity: 0.75; }',
      '#carepilot-send {',
      '  width: 42px; height: 42px; border-radius: 8px; border: none;',
      '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
      '  cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '  flex-shrink: 0; transition: background 0.15s ease, transform 0.1s ease, opacity 0.15s ease;',
      '}',
      '#carepilot-send:hover:not(:disabled) { background: ' + COLORS.primaryDark + '; }',
      '#carepilot-send:active:not(:disabled) { transform: scale(0.92); }',
      '#carepilot-send:disabled { opacity: 0.45; cursor: default; transform: none; }',
      '#carepilot-send:focus-visible { outline: 3px solid rgba(0,97,148,0.35); outline-offset: 1px; }',

      /* --- Typing indicator --- */
      '.cp-typing { display: inline-flex; align-items: center; gap: 5px; padding: 10px 14px; border-radius: 14px; background: ' + COLORS.surfaceLow + '; border: 1px solid ' + COLORS.surfaceHigh + '; align-self: flex-start; }',
      '.cp-typing span.cp-tdot {',
      '  width: 6px; height: 6px; border-radius: 9999px; background: ' + COLORS.primary + ';',
      '  animation: cpBounce 1.2s infinite ease-in-out;',
      '}',
      '.cp-typing span.cp-tdot:nth-child(2) { animation-delay: 0.15s; }',
      '.cp-typing span.cp-tdot:nth-child(3) { animation-delay: 0.3s; }',
      '.cp-typing small { font-family: Inter, sans-serif; font-size: 11px; color: ' + COLORS.onSurfaceVar + '; margin-left: 4px; }',
      '@keyframes cpBounce { 0%,80%,100% { transform: translateY(0); opacity: 0.5; } 40% { transform: translateY(-4px); opacity: 1; } }',

      /* --- Mobile (<= 480px): full-width bottom sheet above nav bar --- */
      '@media (max-width: 480px) {',
      '  #carepilot-panel {',
      '    bottom: 0; right: 0; left: 0; z-index: 60;',
      '    width: 100%; max-width: 100%;',
      '    height: min(82vh, calc(100vh - 72px));',
      '    height: min(82dvh, calc(100dvh - 72px));',
      '    border-radius: 20px 20px 0 0;',
      '    transform: translateY(100%); opacity: 1;',
      '  }',
      '  #carepilot-panel.cp-visible { transform: translateY(0); }',
      '  #carepilot-inputbar { padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }',
      '  #carepilot-fab { bottom: calc(88px + env(safe-area-inset-bottom, 0px)); right: 12px; }',
      '}'
    ].join('\n');
    document.head.appendChild(style);

    // ── Helpers ───────────────────────────────────────────────────────────
    function el(tag, attrs, children) {
      var node = document.createElement(tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          if (k === 'className') node.className = attrs[k];
          else if (k === 'textContent') node.textContent = attrs[k];
          else node.setAttribute(k, attrs[k]);
        });
      }
      if (children) {
        children.forEach(function (c) {
          if (c) node.appendChild(c);
        });
      }
      return node;
    }

    function timeStr(ts) {
      var d = ts ? new Date(ts) : new Date();
      var h = d.getHours();
      var m = d.getMinutes();
      var ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ampm;
    }

    // XSS-safe inline markdown renderer (**bold**, *italic*, `code`, safe [links](https://...))
    function appendInlineBold(container, text) {
      var pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\)|\*[^*\n]+\*)/g;
      var str = String(text || '');
      var lastIndex = 0;
      var match;
      while ((match = pattern.exec(str)) !== null) {
        if (match.index > lastIndex) {
          container.appendChild(document.createTextNode(str.slice(lastIndex, match.index)));
        }
        var token = match[0];
        if (token.slice(0, 2) === '**' && token.slice(-2) === '**') {
          container.appendChild(el('strong', { textContent: token.slice(2, -2) }));
        } else if (token[0] === '`' && token[token.length - 1] === '`') {
          container.appendChild(el('code', { className: 'cp-code', textContent: token.slice(1, -1) }));
        } else if (token[0] === '[' && match[2]) {
          var closeBracket = token.indexOf('](');
          var label = token.slice(1, closeBracket);
          container.appendChild(el('a', {
            className: 'cp-link',
            href: match[2],
            target: '_blank',
            rel: 'noopener noreferrer',
            textContent: label
          }));
        } else if (token[0] === '*' && token[token.length - 1] === '*' && token.length > 2) {
          container.appendChild(el('em', { textContent: token.slice(1, -1) }));
        } else {
          container.appendChild(document.createTextNode(token));
        }
        lastIndex = pattern.lastIndex;
      }
      if (lastIndex < str.length) {
        container.appendChild(document.createTextNode(str.slice(lastIndex)));
      }
    }

    function parseTableCells(line) {
      var cleaned = line.trim().replace(/^\|/, '').replace(/\|$/, '');
      return cleaned.split('|').map(function (c) { return c.trim(); });
    }

    function isTableSeparator(line) {
      return /^\|?[\s:\-]+\|[\s:\-|]+\|?$/.test(line.trim());
    }

    function renderFormattedText(container, text) {
      var lines = String(text || '').split(/\r?\n/);
      var i = 0;
      while (i < lines.length) {
        var line = lines[i];
        var trimmed = line.trim();

        // Horizontal rule
        if (/^---+$/.test(trimmed)) {
          container.appendChild(el('hr', { className: 'cp-hr' }));
          i++;
          continue;
        }

        // Markdown table
        if (trimmed.indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
          var wrap = el('div', { className: 'cp-table-wrap' });
          var table = el('table', { className: 'cp-table' });
          var thead = el('thead');
          var headRow = el('tr');
          parseTableCells(line).forEach(function (cell) {
            var th = el('th');
            appendInlineBold(th, cell);
            headRow.appendChild(th);
          });
          thead.appendChild(headRow);
          table.appendChild(thead);

          var tbody = el('tbody');
          i += 2;
          while (i < lines.length && lines[i].trim().indexOf('|') !== -1) {
            var tr = el('tr');
            parseTableCells(lines[i]).forEach(function (cell) {
              var td = el('td');
              appendInlineBold(td, cell);
              tr.appendChild(td);
            });
            tbody.appendChild(tr);
            i++;
          }
          table.appendChild(tbody);
          wrap.appendChild(table);
          container.appendChild(wrap);
          continue;
        }

        // Heading (#, ##, ###, ####)
        var headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
        if (headingMatch) {
          var h = el('div', { className: 'cp-heading' });
          appendInlineBold(h, headingMatch[1]);
          container.appendChild(h);
          i++;
          continue;
        }

        // Bullet or numbered list
        var bulletMatch = trimmed.match(/^(?:[•\-\*])\s+(.*)$/);
        var numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (bulletMatch) {
          var row = el('div', { className: 'cp-bullet' });
          row.appendChild(el('span', { className: 'cp-bullet-dot', textContent: '•' }));
          var content = el('span');
          appendInlineBold(content, bulletMatch[1]);
          row.appendChild(content);
          container.appendChild(row);
        } else if (numMatch) {
          var nRow = el('div', { className: 'cp-bullet' });
          nRow.appendChild(el('span', { className: 'cp-bullet-dot', textContent: numMatch[1] }));
          var nContent = el('span');
          appendInlineBold(nContent, numMatch[2]);
          nRow.appendChild(nContent);
          container.appendChild(nRow);
        } else if (!trimmed) {
          if (i > 0) container.appendChild(el('div', { style: 'height:5px;' }));
        } else {
          var p = el('div');
          appendInlineBold(p, line);
          container.appendChild(p);
        }
        i++;
      }
    }

    function getCurrentPageContext(extra) {
      var pathParts = (window.location.pathname || '').split('/').filter(Boolean);
      var pageName = pathParts.length >= 2 ? pathParts[pathParts.length - 2] : (pathParts[0] || 'home');
      var params = new URLSearchParams(window.location.search || '');
      var treatmentEl = document.getElementById('treatment-select');
      var treatmentId = params.get('treatment') || (treatmentEl && treatmentEl.value) || '';
      var lang = 'en';
      try {
        lang = localStorage.getItem(LANG_KEY) || 'en';
      } catch (e) { /* ignore storage errors */ }

      var ctx = { page: pageName, language: lang };
      if (treatmentId) ctx.treatmentId = treatmentId;
      if (extra && typeof extra === 'object') {
        Object.keys(extra).forEach(function (k) { ctx[k] = extra[k]; });
      }
      return ctx;
    }

    function loadSessionMessages() {
      try {
        var raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.slice(-MAX_STORED_MESSAGES) : [];
      } catch (e) {
        return [];
      }
    }

    function saveSessionMessages() {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(sessionMessages.slice(-MAX_STORED_MESSAGES)));
      } catch (e) { /* ignore storage errors */ }
    }

    function buildHistoryForApi() {
      return sessionMessages
        .filter(function (m) { return !m.isError && (m.role === 'user' || m.role === 'model'); })
        .slice(-10)
        .map(function (m) { return { role: m.role, text: m.text }; });
    }

    // ── Build DOM ─────────────────────────────────────────────────────────
    var fabIcon = el('span', { className: 'material-symbols-outlined cp-icon', textContent: 'smart_toy' });
    var fab = el('button', {
      id: 'carepilot-fab',
      type: 'button',
      'aria-label': 'Open CarePilot chat assistant',
      'aria-expanded': 'false',
      'aria-controls': 'carepilot-panel'
    }, [
      fabIcon,
      el('span', { className: 'cp-dot', 'aria-hidden': 'true' })
    ]);

    var panel = el('div', {
      id: 'carepilot-panel',
      role: 'dialog',
      'aria-label': 'CarePilot chat',
      'aria-hidden': 'true'
    });

    var subtitleEl = el('div', { className: 'cp-subtitle', textContent: 'AI Care Navigator • Gemini' });

    var clearBtn = el('button', {
      className: 'cp-hdr-btn',
      type: 'button',
      title: 'Clear conversation',
      'aria-label': 'Clear conversation'
    }, [
      el('span', { className: 'material-symbols-outlined', textContent: 'delete_sweep', style: 'font-size:19px;' })
    ]);

    var closeBtn = el('button', {
      className: 'cp-hdr-btn',
      type: 'button',
      'aria-label': 'Close CarePilot chat'
    }, [
      el('span', { className: 'material-symbols-outlined', textContent: 'close', style: 'font-size:20px;' })
    ]);

    var LANG_ORDER = [
      { code: 'en', label: 'EN', title: 'Language: English (click to switch)' },
      { code: 'te', label: 'తె', title: 'Language: Telugu (click to switch)' },
      { code: 'hi', label: 'हि', title: 'Language: Hindi (click to switch)' }
    ];

    function getActiveLangCode() {
      try { return localStorage.getItem(LANG_KEY) || 'en'; } catch (e) { return 'en'; }
    }

    var langPillBtn = el('button', {
      className: 'cp-lang-btn',
      type: 'button',
      'aria-label': 'Switch CarePilot reply language'
    });

    function syncLangPill() {
      var code = getActiveLangCode();
      var item = LANG_ORDER.find(function (l) { return l.code === code; }) || LANG_ORDER[0];
      langPillBtn.textContent = item.label;
      langPillBtn.title = item.title;
    }
    syncLangPill();

    langPillBtn.addEventListener('click', function () {
      var cur = getActiveLangCode();
      var idx = LANG_ORDER.findIndex(function (l) { return l.code === cur; });
      var next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
      try { localStorage.setItem(LANG_KEY, next.code); } catch (e) {}
      syncLangPill();
    });

    var header = el('div', { id: 'carepilot-header' }, [
      el('div', { className: 'cp-avatar' }, [
        el('span', { className: 'material-symbols-outlined', textContent: 'smart_toy', style: 'font-size:20px;' })
      ]),
      el('div', { className: 'cp-title-wrap' }, [
        el('div', { className: 'cp-title', textContent: 'CarePilot' }),
        subtitleEl
      ]),
      el('div', { className: 'cp-hdr-actions' }, [langPillBtn, clearBtn, closeBtn])
    ]);

    var messagesArea = el('div', {
      id: 'carepilot-messages',
      'aria-live': 'polite'
    });

    var fileInput = el('input', {
      id: 'carepilot-file-input',
      type: 'file',
      accept: 'image/jpeg,image/png,image/webp,application/pdf',
      style: 'display:none;'
    });

    var attachBar = el('div', { id: 'carepilot-attach-bar' });

    var attachBtn = el('button', {
      id: 'carepilot-attach-btn',
      type: 'button',
      title: 'Upload hospital bill or prescription (JPG, PNG, WebP, PDF, max 4 MB)',
      'aria-label': 'Upload bill or prescription'
    }, [
      el('span', { className: 'material-symbols-outlined', textContent: 'attach_file', style: 'font-size:20px;' })
    ]);

    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    var micIcon = el('span', { className: 'material-symbols-outlined', textContent: 'mic', style: 'font-size:20px;' });
    var micBtn = el('button', {
      id: 'carepilot-mic-btn',
      type: 'button',
      title: 'Speak your question (English, Telugu, Hindi)',
      'aria-label': 'Voice input',
      style: SpeechRec ? '' : 'display:none;'
    }, [micIcon]);

    var input = el('input', {
      id: 'carepilot-input',
      type: 'text',
      placeholder: 'Ask about treatment, city, budget…',
      autocomplete: 'off',
      'aria-label': 'Message CarePilot'
    });
    var sendBtn = el('button', {
      id: 'carepilot-send',
      type: 'button',
      'aria-label': 'Send message'
    }, [
      el('span', { className: 'material-symbols-outlined', textContent: 'send', style: 'font-size:20px;' })
    ]);
    sendBtn.disabled = true;

    var inputBar = el('div', { id: 'carepilot-inputbar' }, [fileInput, attachBtn, micBtn, input, sendBtn]);

    var CONSENT_KEY = 'carepilot_doc_consent_v1';
    var consentBar = el('div', { id: 'carepilot-consent-bar', role: 'alertdialog', 'aria-label': 'Medical document upload privacy notice' });
    var consentText = el('div', {
      textContent: 'Privacy notice: Your bill or prescription is sent to Google Gemini API only for temporary reading and is NOT stored on our server. Please crop or hide your name, phone number, or Aadhaar before uploading.'
    });
    var consentCancel = el('button', { className: 'cp-consent-btn', type: 'button', textContent: 'Cancel' });
    var consentAccept = el('button', { className: 'cp-consent-btn cp-accept', type: 'button', textContent: 'I Understand & Upload' });
    consentBar.appendChild(consentText);
    consentBar.appendChild(el('div', { className: 'cp-consent-actions' }, [consentCancel, consentAccept]));

    function requestBillUploadWithConsent() {
      if (isBusy) return;
      var accepted = false;
      try { accepted = sessionStorage.getItem(CONSENT_KEY) === 'yes'; } catch (e) {}
      if (accepted) {
        fileInput.click();
        return;
      }
      consentBar.classList.add('cp-show');
    }

    consentCancel.addEventListener('click', function () {
      consentBar.classList.remove('cp-show');
    });
    consentAccept.addEventListener('click', function () {
      try { sessionStorage.setItem(CONSENT_KEY, 'yes'); } catch (e) {}
      consentBar.classList.remove('cp-show');
      if (!isBusy) fileInput.click();
    });

    panel.appendChild(header);
    panel.appendChild(messagesArea);
    panel.appendChild(consentBar);
    panel.appendChild(attachBar);
    panel.appendChild(inputBar);

    var root = el('div', { id: 'carepilot-root' }, [panel, fab]);
    document.body.appendChild(root);

    // ── State ─────────────────────────────────────────────────────────────
    var sessionMessages = loadSessionMessages();
    var pendingFile = null; // { name, mimeType, dataBase64, size }
    var isOpen = false;
    var isBusy = false;
    var renderedOnce = false;

    function updateSendEnabled() {
      sendBtn.disabled = isBusy || (!pendingFile && input.value.trim().length === 0);
    }

    function clearPendingFile() {
      pendingFile = null;
      fileInput.value = '';
      attachBar.innerHTML = '';
      attachBar.classList.remove('cp-has-file');
      updateSendEnabled();
    }

    function renderPendingFile() {
      attachBar.innerHTML = '';
      if (!pendingFile) {
        attachBar.classList.remove('cp-has-file');
        updateSendEnabled();
        return;
      }
      var sizeKb = Math.max(1, Math.round(pendingFile.size / 1024));
      var removeBtn = el('button', { className: 'cp-attach-remove', type: 'button', 'aria-label': 'Remove attached file' }, [
        el('span', { className: 'material-symbols-outlined', textContent: 'close', style: 'font-size:15px;' })
      ]);
      removeBtn.addEventListener('click', clearPendingFile);

      var pill = el('div', { className: 'cp-attach-pill' }, [
        el('span', { className: 'material-symbols-outlined', textContent: pendingFile.mimeType === 'application/pdf' ? 'picture_as_pdf' : 'image', style: 'font-size:15px;color:' + COLORS.primary + ';' }),
        el('span', { className: 'cp-attach-name', textContent: pendingFile.name + ' (' + sizeKb + ' KB)' }),
        removeBtn
      ]);
      attachBar.appendChild(pill);
      attachBar.classList.add('cp-has-file');
      updateSendEnabled();
    }

    function scrollToBottom() {
      messagesArea.scrollTop = messagesArea.scrollHeight;
    }

    function renderWelcomeAndChips() {
      var group = el('div', { className: 'cp-msg-group cp-group-bot' });
      var bubble = el('div', { className: 'cp-bubble cp-bot' });
      renderFormattedText(
        bubble,
        '**Hi! I\'m CarePilot**\nYour Gemini-powered full-journey care navigator. Tell me your treatment, location, budget, and transport preference (or upload a bill/prescription 📎) and I\'ll:\n• Recommend the **best + affordable + nearest** hospital for your finances\n• Estimate **treatment OOP + round-trip transport** across all visits\n• Check PM-JAY, Aarogyasri, CGHS & ESIC eligibility\n• Explain hospital bills & flag generic savings'
      );
      bubble.appendChild(el('span', { className: 'cp-time', textContent: timeStr() }));
      group.appendChild(bubble);

      var chipsWrap = el('div', { className: 'cp-chips', id: 'carepilot-starters' });
      STARTER_PROMPTS.forEach(function (promptText) {
        var chip = el('button', {
          className: 'cp-chip',
          type: 'button',
          textContent: promptText
        });
        chip.addEventListener('click', function () {
          sendMessage(promptText);
        });
        chipsWrap.appendChild(chip);
      });
      chipsWrap.appendChild(el('button', { className: 'cp-chip', type: 'button', textContent: '📎 Explain a bill / prescription' }));
      chipsWrap.lastChild.addEventListener('click', function () {
        requestBillUploadWithConsent();
      });
      group.appendChild(chipsWrap);
      messagesArea.appendChild(group);
    }

    function appendMessageDOM(msg) {
      var group = el('div', {
        className: 'cp-msg-group ' + (msg.role === 'user' ? 'cp-group-user' : 'cp-group-bot')
      });

      var bubbleClass = msg.role === 'user'
        ? 'cp-bubble cp-user'
        : (msg.isError ? 'cp-bubble cp-error' : 'cp-bubble cp-bot');

      var bubble = el('div', { className: bubbleClass });
      if (msg.role === 'user') {
        bubble.appendChild(document.createTextNode(msg.text));
        bubble.appendChild(el('span', { className: 'cp-time', textContent: timeStr(msg.ts) }));
      } else {
        renderFormattedText(bubble, msg.text);
        var metaRow = el('div', { className: 'cp-meta-row' });
        metaRow.appendChild(el('span', { className: 'cp-time', textContent: timeStr(msg.ts) }));
        if (window.speechSynthesis && !msg.isError) {
          var speakBtn = el('button', {
            className: 'cp-speak-btn',
            type: 'button',
            title: 'Read aloud',
            'aria-label': 'Read message aloud'
          }, [
            el('span', { className: 'material-symbols-outlined', textContent: 'volume_up', style: 'font-size:15px;' })
          ]);
          speakBtn.addEventListener('click', function () {
            speakText(msg.text, speakBtn);
          });
          metaRow.appendChild(speakBtn);
        }
        bubble.appendChild(metaRow);
      }
      group.appendChild(bubble);

      if (msg.role === 'model' && Array.isArray(msg.usedTools) && msg.usedTools.length > 0) {
        var toolRow = el('div', { className: 'cp-tools' });
        msg.usedTools.forEach(function (toolName) {
          var badge = el('span', { className: 'cp-tool-badge' }, [
            el('span', { className: 'material-symbols-outlined', textContent: 'verified', style: 'font-size:12px;' }),
            document.createTextNode(TOOL_LABELS[toolName] || toolName)
          ]);
          toolRow.appendChild(badge);
        });
        group.appendChild(toolRow);
      }

      if (msg.role === 'model' && Array.isArray(msg.actions) && msg.actions.length > 0) {
        var actionRow = el('div', { className: 'cp-actions' });
        msg.actions.forEach(function (action) {
          if (!action || !action.href || !action.label) return;
          // Allow only safe relative navigation links
          if (!/^(\.\.\/|\/|#)/.test(action.href)) return;
          var a = el('a', { className: 'cp-action-btn', href: action.href }, [
            el('span', { className: 'material-symbols-outlined', textContent: action.icon || 'arrow_forward', style: 'font-size:14px;' }),
            document.createTextNode(action.label)
          ]);
          actionRow.appendChild(a);
        });
        if (actionRow.children.length > 0) group.appendChild(actionRow);
      }

      messagesArea.appendChild(group);
      scrollToBottom();
    }

    function renderTranscript() {
      messagesArea.innerHTML = '';
      if (sessionMessages.length === 0) {
        renderWelcomeAndChips();
      } else {
        sessionMessages.forEach(appendMessageDOM);
      }
      scrollToBottom();
    }

    function removeTyping() {
      var existing = messagesArea.querySelector('.cp-typing');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    }

    function showTyping() {
      removeTyping();
      var typing = el('div', { className: 'cp-typing', 'aria-label': 'CarePilot is thinking' }, [
        el('span', { className: 'cp-tdot' }),
        el('span', { className: 'cp-tdot' }),
        el('span', { className: 'cp-tdot' }),
        el('small', { textContent: 'Checking data…' })
      ]);
      messagesArea.appendChild(typing);
      scrollToBottom();
    }

    function getSpeechLocale() {
      var lang = 'en';
      try { lang = localStorage.getItem(LANG_KEY) || 'en'; } catch (e) {}
      if (lang === 'te') return 'te-IN';
      if (lang === 'hi') return 'hi-IN';
      return 'en-IN';
    }

    var activeSpeakBtn = null;
    function stopSpeaking() {
      if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      if (activeSpeakBtn) {
        var icon = activeSpeakBtn.querySelector('.material-symbols-outlined');
        if (icon) icon.textContent = 'volume_up';
        activeSpeakBtn = null;
      }
    }

    function speakText(rawText, btn) {
      if (!window.speechSynthesis) return;
      var wasSame = activeSpeakBtn === btn;
      stopSpeaking();
      if (wasSame) return;

      var clean = String(rawText || '').replace(/\*\*/g, '').replace(/[•\*]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      var utter = new SpeechSynthesisUtterance(clean);
      utter.lang = getSpeechLocale();
      utter.rate = 1.0;
      activeSpeakBtn = btn;
      var icon = btn.querySelector('.material-symbols-outlined');
      if (icon) icon.textContent = 'stop_circle';
      utter.onend = stopSpeaking;
      utter.onerror = stopSpeaking;
      window.speechSynthesis.speak(utter);
    }

    var recognition = null;
    var isListening = false;
    function stopListening() {
      if (recognition && isListening) {
        try { recognition.stop(); } catch (e) {}
      }
      isListening = false;
      micBtn.classList.remove('cp-listening');
      micIcon.textContent = 'mic';
      micBtn.setAttribute('aria-label', 'Voice input');
    }

    if (SpeechRec) {
      micBtn.addEventListener('click', function () {
        if (isBusy) return;
        if (isListening) {
          stopListening();
          return;
        }
        try {
          var baseText = input.value.trim();
          var lastFinal = '';
          recognition = new SpeechRec();
          recognition.lang = getSpeechLocale();
          recognition.continuous = false;
          recognition.interimResults = false;
          recognition.maxAlternatives = 1;
          recognition.onstart = function () {
            isListening = true;
            baseText = input.value.trim();
            lastFinal = '';
            micBtn.classList.add('cp-listening');
            micIcon.textContent = 'mic_off';
            micBtn.setAttribute('aria-label', 'Stop voice input');
          };
          recognition.onresult = function (event) {
            if (!event || !event.results) return;
            // Rebuild from the latest recognition result list instead of appending
            // repeatedly to input.value (prevents duplicated phrases in Chrome/Edge).
            var parts = [];
            for (var ri = 0; ri < event.results.length; ri++) {
              var res = event.results[ri];
              if (res && res[0] && res[0].transcript && res.isFinal !== false) {
                var chunk = String(res[0].transcript).trim();
                if (chunk && chunk !== parts[parts.length - 1]) parts.push(chunk);
              }
            }
            var transcript = parts.join(' ').trim();
            // Fallback for browsers that return a single non-flagged entry
            if (!transcript && event.results.length > 0) {
              var lastRes = event.results[event.results.length - 1];
              if (lastRes && lastRes[0] && lastRes[0].transcript) {
                transcript = String(lastRes[0].transcript).trim();
              }
            }
            if (transcript && transcript !== lastFinal) {
              lastFinal = transcript;
              input.value = (baseText ? baseText + ' ' : '') + transcript;
              updateSendEnabled();
              input.focus();
            }
          };
          recognition.onerror = function () { stopListening(); };
          recognition.onend = function () { stopListening(); };
          recognition.start();
        } catch (e) {
          stopListening();
        }
      });
    }

    function setBusy(busy) {
      isBusy = busy;
      input.disabled = busy;
      attachBtn.disabled = busy;
      micBtn.disabled = busy;
      if (busy) stopListening();
      updateSendEnabled();
    }

    // ── Probe backend health once (updates subtitle honestly) ─────────────
    function checkBackendHealth() {
      if (typeof fetch !== 'function') return;
      fetch('/api/health', { cache: 'no-store' })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (!data) return;
          if (data.geminiConfigured) {
            subtitleEl.textContent = 'Gemini Live • ' + (data.stats ? data.stats.directoryHospitals.toLocaleString('en-IN') + ' hospitals' : 'Ready');
          } else {
            subtitleEl.textContent = 'API key required on server';
          }
        })
        .catch(function () {
          subtitleEl.textContent = 'Backend offline — start server.js';
        });
    }

    // ── Toggle panel ──────────────────────────────────────────────────────
    function setOpen(nextState) {
      isOpen = nextState;
      panel.classList.toggle('cp-visible', isOpen);
      panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      fab.classList.toggle('cp-open', isOpen);
      fab.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      fab.setAttribute('aria-label', isOpen ? 'Close CarePilot chat assistant' : 'Open CarePilot chat assistant');
      fabIcon.textContent = isOpen ? 'close' : 'smart_toy';

      if (isOpen) {
        syncLangPill();
        if (!renderedOnce) {
          renderedOnce = true;
          renderTranscript();
          checkBackendHealth();
        }
        setTimeout(function () { if (!isBusy) input.focus(); }, 220);
      } else {
        stopSpeaking();
        stopListening();
        fab.focus();
      }
    }

    fab.addEventListener('click', function () { setOpen(!isOpen); });
    closeBtn.addEventListener('click', function () { setOpen(false); });
    clearBtn.addEventListener('click', function () {
      if (isBusy) return;
      stopSpeaking();
      stopListening();
      sessionMessages = [];
      saveSessionMessages();
      renderTranscript();
      input.focus();
    });

    attachBtn.addEventListener('click', function () {
      requestBillUploadWithConsent();
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (ALLOWED_UPLOAD_MIMES.indexOf(file.type) === -1) {
        appendMessageDOM({
          role: 'model',
          isError: true,
          text: 'Please upload a JPG, PNG, WebP image, or PDF file (max 4 MB).',
          ts: Date.now()
        });
        fileInput.value = '';
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        appendMessageDOM({
          role: 'model',
          isError: true,
          text: 'That file is larger than 4 MB. Please pick a smaller photo or PDF.',
          ts: Date.now()
        });
        fileInput.value = '';
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        pendingFile = {
          name: file.name,
          mimeType: file.type,
          size: file.size,
          dataBase64: String(reader.result || '')
        };
        renderPendingFile();
        input.focus();
      };
      reader.onerror = function () {
        appendMessageDOM({
          role: 'model',
          isError: true,
          text: 'Could not read that file. Please try selecting it again.',
          ts: Date.now()
        });
      };
      reader.readAsDataURL(file);
    });

    // ── Send message (text or multimodal bill/prescription) ───────────────
    async function sendMessage(rawText, contextOverride) {
      var text = String(rawText || '').trim();
      var fileToSend = pendingFile;
      if ((!text && !fileToSend) || isBusy) return;

      // Remove starter chips once conversation begins
      var starters = document.getElementById('carepilot-starters');
      if (starters && starters.parentNode) starters.parentNode.removeChild(starters);

      var displayText = fileToSend
        ? ('📎 ' + fileToSend.name + (text ? '\n' + text : ''))
        : text;

      var history = buildHistoryForApi();
      var userMsg = { role: 'user', text: displayText, ts: Date.now() };
      sessionMessages.push(userMsg);
      saveSessionMessages();
      appendMessageDOM(userMsg);

      input.value = '';
      if (fileToSend) clearPendingFile();
      setBusy(true);
      showTyping();

      try {
        var endpoint = fileToSend ? '/api/carepilot/analyze-doc' : '/api/carepilot';
        var bodyPayload = fileToSend
          ? {
              dataBase64: fileToSend.dataBase64,
              mimeType: fileToSend.mimeType,
              question: text,
              context: getCurrentPageContext(contextOverride)
            }
          : {
              message: text,
              history: history,
              context: getCurrentPageContext(contextOverride)
            };

        var response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload)
        });

        var payload = {};
        try { payload = await response.json(); } catch (e) { payload = {}; }

        removeTyping();

        if (!response.ok) {
          var friendlyError = payload.error;
          if (!friendlyError && response.status === 404) {
            friendlyError = 'CarePilot\'s Gemini backend (/api/carepilot) isn\'t running on this URL (404). Open the app on http://localhost:8080 (after running `npm start`) or your live Google Cloud Run URL — static hosts like Vercel cannot run the backend API.';
          }
          var errMsg = {
            role: 'model',
            isError: true,
            text: friendlyError || ('CarePilot returned an error (' + response.status + '). Please try again.'),
            ts: Date.now()
          };
          appendMessageDOM(errMsg);
          return;
        }

        var botMsg = {
          role: 'model',
          text: payload.reply || 'Sorry, I received an empty response. Please try again.',
          usedTools: Array.isArray(payload.usedTools) ? payload.usedTools : [],
          actions: Array.isArray(payload.actions) ? payload.actions : [],
          ts: Date.now()
        };
        sessionMessages.push(botMsg);
        saveSessionMessages();
        appendMessageDOM(botMsg);
      } catch (err) {
        removeTyping();
        appendMessageDOM({
          role: 'model',
          isError: true,
          text: 'Could not reach the CarePilot server. Run `npm start` (with `GEMINI_API_KEY` set) to connect to Gemini.',
          ts: Date.now()
        });
      } finally {
        setBusy(false);
        if (isOpen) input.focus();
      }
    }

    sendBtn.addEventListener('click', function () { sendMessage(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage(input.value);
      }
    });
    input.addEventListener('input', updateSendEnabled);

    // ── Close on Escape ───────────────────────────────────────────────────
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) setOpen(false);
    });

    // ── Public API so pages (e.g. Cost Estimator) can open CarePilot ──────
    window.CarePilot = {
      open: function () { setOpen(true); },
      close: function () { setOpen(false); },
      openWithPrompt: function (promptText, contextOverride) {
        if (!isOpen) setOpen(true);
        if (promptText) {
          setTimeout(function () { sendMessage(promptText, contextOverride); }, 180);
        }
      },
      setLanguage: function (lang) {
        try { localStorage.setItem(LANG_KEY, String(lang || 'en')); } catch (e) { /* ignore */ }
        syncLangPill();
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCarePilot);
  } else {
    initCarePilot();
  }
})();
