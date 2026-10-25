// CarePilot — Floating AI Chat Widget for CareCost AI
// Self-contained: injects its own styles and DOM. No dependencies beyond the page's existing fonts.

(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  if (document.getElementById('carepilot-root')) return; // prevent double-init

  // ── Design-system tokens (from DESIGN.md) ─────────────────────────────
  var COLORS = {
    primary:        '#006194',
    primaryDark:    '#004b73',
    onPrimary:      '#ffffff',
    surface:        '#f7f9ff',
    surfaceLow:     '#edf4ff',
    surfaceHigh:    '#d8eaff',
    onSurface:      '#061d2f',
    onSurfaceVar:   '#3f4850',
    outline:        '#707881',
    outlineVar:     '#bfc7d2',
    secondary:      '#006a61',
    secondaryContainer: '#86f2e4',
    error:          '#ba1a1a'
  };

  // ── Inject styles ──────────────────────────────────────────────────────
  var style = document.createElement('style');
  style.textContent = [
    /* --- FAB --- */
    '#carepilot-fab {',
    '  position: fixed; bottom: 96px; right: 16px; z-index: 48;',
    '  width: 56px; height: 56px; border-radius: 9999px;',
    '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
    '  border: none; cursor: pointer; display: flex; align-items: center; justify-content: center;',
    '  box-shadow: 0 12px 28px -6px rgba(15,37,55,0.12), 0 4px 10px -2px rgba(15,37,55,0.06);',
    '  transition: transform 0.2s ease, box-shadow 0.2s ease;',
    '}',
    '#carepilot-fab:hover { transform: scale(1.07); box-shadow: 0 16px 32px -6px rgba(15,37,55,0.18), 0 6px 14px -2px rgba(15,37,55,0.08); }',
    '#carepilot-fab:active { transform: scale(0.95); }',
    '#carepilot-fab .cp-icon { font-size: 28px; transition: transform 0.25s ease; }',
    '#carepilot-fab.cp-open .cp-icon { transform: rotate(90deg); }',

    /* --- Notification dot on FAB --- */
    '#carepilot-fab .cp-dot {',
    '  position: absolute; top: 8px; right: 8px; width: 10px; height: 10px;',
    '  border-radius: 9999px; background: ' + COLORS.secondary + ';',
    '  border: 2px solid ' + COLORS.onPrimary + ';',
    '  transition: opacity 0.2s ease;',
    '}',
    '#carepilot-fab.cp-open .cp-dot { opacity: 0; }',

    /* --- Panel --- */
    '#carepilot-panel {',
    '  position: fixed; bottom: 160px; right: 16px; z-index: 47;',
    '  width: 360px; max-width: calc(100vw - 32px);',
    '  max-height: min(520px, calc(100vh - 220px));',
    '  border-radius: 16px; overflow: hidden;',
    '  background: ' + COLORS.surface + ';',
    '  border: 1px solid ' + COLORS.outlineVar + ';',
    '  box-shadow: 0 12px 28px -6px rgba(15,37,55,0.12), 0 4px 10px -2px rgba(15,37,55,0.06);',
    '  display: flex; flex-direction: column;',
    '  transform: translateY(16px) scale(0.95); opacity: 0; pointer-events: none;',
    '  transition: transform 0.25s cubic-bezier(0.4,0,0.2,1), opacity 0.2s ease;',
    '}',
    '#carepilot-panel.cp-visible {',
    '  transform: translateY(0) scale(1); opacity: 1; pointer-events: auto;',
    '}',

    /* --- Header --- */
    '#carepilot-header {',
    '  display: flex; align-items: center; gap: 10px; padding: 14px 16px;',
    '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
    '  flex-shrink: 0;',
    '}',
    '#carepilot-header .cp-avatar {',
    '  width: 34px; height: 34px; border-radius: 9999px; flex-shrink: 0;',
    '  background: rgba(255,255,255,0.18); display: flex; align-items: center; justify-content: center;',
    '}',
    '#carepilot-header .cp-title { font-family: "Plus Jakarta Sans", sans-serif; font-weight: 700; font-size: 16px; line-height: 22px; }',
    '#carepilot-header .cp-subtitle { font-family: Inter, sans-serif; font-weight: 400; font-size: 12px; line-height: 16px; opacity: 0.85; }',
    '#carepilot-header .cp-close-btn {',
    '  margin-left: auto; background: none; border: none; color: ' + COLORS.onPrimary + ';',
    '  cursor: pointer; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;',
    '  border-radius: 9999px; transition: background 0.15s ease;',
    '}',
    '#carepilot-header .cp-close-btn:hover { background: rgba(255,255,255,0.15); }',

    /* --- Messages area --- */
    '#carepilot-messages {',
    '  flex: 1 1 0%; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px;',
    '  min-height: 200px;',
    '}',
    '#carepilot-messages::-webkit-scrollbar { width: 4px; }',
    '#carepilot-messages::-webkit-scrollbar-thumb { background: ' + COLORS.outlineVar + '; border-radius: 9999px; }',

    /* --- Bubble --- */
    '.cp-bubble {',
    '  max-width: 85%; padding: 10px 14px; border-radius: 14px;',
    '  font-family: Inter, sans-serif; font-size: 14px; line-height: 20px; font-weight: 400;',
    '  color: ' + COLORS.onSurface + '; word-break: break-word;',
    '}',
    '.cp-bubble.cp-bot {',
    '  align-self: flex-start; background: ' + COLORS.surfaceLow + ';',
    '  border-bottom-left-radius: 4px;',
    '}',
    '.cp-bubble.cp-user {',
    '  align-self: flex-end; background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
    '  border-bottom-right-radius: 4px;',
    '}',
    '.cp-bubble .cp-bold { font-weight: 600; }',
    '.cp-bubble .cp-time {',
    '  display: block; margin-top: 4px; font-size: 11px; opacity: 0.55; font-weight: 500;',
    '}',

    /* --- Input bar --- */
    '#carepilot-inputbar {',
    '  display: flex; align-items: center; gap: 8px; padding: 10px 12px;',
    '  border-top: 1px solid ' + COLORS.outlineVar + '; flex-shrink: 0;',
    '  background: ' + COLORS.surface + ';',
    '}',
    '#carepilot-input {',
    '  flex: 1 1 0%; height: 40px; padding: 0 12px; border-radius: 8px;',
    '  border: 1.5px solid ' + COLORS.outlineVar + '; background: #ffffff;',
    '  font-family: Inter, sans-serif; font-size: 14px; color: ' + COLORS.onSurface + ';',
    '  outline: none; transition: border-color 0.15s ease;',
    '}',
    '#carepilot-input::placeholder { color: ' + COLORS.outline + '; }',
    '#carepilot-input:focus { border-color: ' + COLORS.primary + '; box-shadow: 0 0 0 3px rgba(0,97,148,0.12); }',
    '#carepilot-send {',
    '  width: 40px; height: 40px; border-radius: 8px; border: none;',
    '  background: ' + COLORS.primary + '; color: ' + COLORS.onPrimary + ';',
    '  cursor: pointer; display: flex; align-items: center; justify-content: center;',
    '  flex-shrink: 0; transition: background 0.15s ease, transform 0.1s ease;',
    '}',
    '#carepilot-send:hover { background: ' + COLORS.primaryDark + '; }',
    '#carepilot-send:active { transform: scale(0.92); }',
    '#carepilot-send:disabled { opacity: 0.45; cursor: default; transform: none; }',

    /* --- Typing indicator --- */
    '.cp-typing { display: flex; gap: 4px; padding: 10px 14px; align-self: flex-start; }',
    '.cp-typing span {',
    '  width: 7px; height: 7px; border-radius: 9999px; background: ' + COLORS.outline + ';',
    '  animation: cpBounce 1.2s infinite ease-in-out;',
    '}',
    '.cp-typing span:nth-child(2) { animation-delay: 0.15s; }',
    '.cp-typing span:nth-child(3) { animation-delay: 0.3s; }',
    '@keyframes cpBounce { 0%,80%,100%{ transform: translateY(0); } 40%{ transform: translateY(-5px); } }',

    /* --- Mobile (< 480px): full-width bottom sheet --- */
    '@media (max-width: 480px) {',
    '  #carepilot-panel {',
    '    bottom: 0; right: 0; left: 0; width: 100%; max-width: 100%;',
    '    max-height: calc(100vh - 100px); border-radius: 20px 20px 0 0;',
    '    transform: translateY(100%); opacity: 1;',
    '  }',
    '  #carepilot-panel.cp-visible { transform: translateY(0); }',
    '  #carepilot-fab { bottom: 88px; right: 12px; }',
    '}'
  ].join('\n');
  document.head.appendChild(style);

  // ── Helpers ─────────────────────────────────────────────────────────────
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'className') node.className = attrs[k];
      else if (k === 'textContent') node.textContent = attrs[k];
      else if (k === 'innerHTML') node.innerHTML = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    if (children) children.forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function timeStr() {
    var d = new Date();
    var h = d.getHours(), m = d.getMinutes();
    var ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ampm;
  }

  // ── Build DOM ──────────────────────────────────────────────────────────

  // FAB button
  var fab = el('button', { id: 'carepilot-fab', 'aria-label': 'Open CarePilot chat assistant' }, [
    el('span', { className: 'material-symbols-outlined cp-icon', textContent: 'robot_2' }),
    el('span', { className: 'cp-dot' })
  ]);

  // Panel
  var panel = el('div', { id: 'carepilot-panel', role: 'dialog', 'aria-label': 'CarePilot chat' });

  // Header
  var header = el('div', { id: 'carepilot-header' }, [
    el('div', { className: 'cp-avatar' }, [
      el('span', { className: 'material-symbols-outlined', textContent: 'robot_2', style: 'font-size:20px;' })
    ]),
    el('div', {}, [
      el('div', { className: 'cp-title', textContent: 'CarePilot' }),
      el('div', { className: 'cp-subtitle', textContent: 'AI Care Navigator' })
    ]),
    (function () {
      var btn = el('button', { className: 'cp-close-btn', 'aria-label': 'Close chat' }, [
        el('span', { className: 'material-symbols-outlined', textContent: 'close', style: 'font-size:20px;' })
      ]);
      btn.addEventListener('click', togglePanel);
      return btn;
    })()
  ]);

  // Messages area
  var messagesArea = el('div', { id: 'carepilot-messages' });

  // Input bar
  var input = el('input', { id: 'carepilot-input', type: 'text', placeholder: 'Ask about treatments, costs…', autocomplete: 'off' });
  var sendBtn = el('button', { id: 'carepilot-send', 'aria-label': 'Send message', disabled: 'true' }, [
    el('span', { className: 'material-symbols-outlined', textContent: 'send', style: 'font-size:20px;' })
  ]);
  var inputBar = el('div', { id: 'carepilot-inputbar' }, [input, sendBtn]);

  // Assemble panel
  panel.appendChild(header);
  panel.appendChild(messagesArea);
  panel.appendChild(inputBar);

  // Mount into body
  var root = el('div', { id: 'carepilot-root' }, [panel, fab]);
  document.body.appendChild(root);

  // ── Welcome message ────────────────────────────────────────────────────
  function addBotBubble(html) {
    var bubble = el('div', { className: 'cp-bubble cp-bot', innerHTML: html + '<span class="cp-time">' + timeStr() + '</span>' });
    messagesArea.appendChild(bubble);
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }

  function addUserBubble(text) {
    var bubble = el('div', { className: 'cp-bubble cp-user' }, [
      document.createTextNode(text),
      el('span', { className: 'cp-time', textContent: timeStr() })
    ]);
    messagesArea.appendChild(bubble);
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }

  function showTypingThenReply(html) {
    var typing = el('div', { className: 'cp-typing' }, [
      el('span'), el('span'), el('span')
    ]);
    messagesArea.appendChild(typing);
    messagesArea.scrollTop = messagesArea.scrollHeight;

    setTimeout(function () {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      addBotBubble(html);
    }, 900 + Math.random() * 400);
  }

  var welcomeShown = false;
  function ensureWelcome() {
    if (welcomeShown) return;
    welcomeShown = true;
    addBotBubble(
      '<span class="cp-bold">Hi! I\'m CarePilot</span> 👋<br>' +
      'Your AI-powered care navigator. I can help you:<br><br>' +
      '• Estimate treatment costs<br>' +
      '• Compare hospitals nearby<br>' +
      '• Find government schemes you qualify for<br>' +
      '• Break down out-of-pocket expenses<br><br>' +
      'How can I help you today?'
    );
  }

  // ── Toggle panel ───────────────────────────────────────────────────────
  var isOpen = false;
  function togglePanel() {
    isOpen = !isOpen;
    panel.classList.toggle('cp-visible', isOpen);
    fab.classList.toggle('cp-open', isOpen);
    fab.querySelector('.cp-icon').textContent = isOpen ? 'close' : 'robot_2';
    fab.setAttribute('aria-label', isOpen ? 'Close CarePilot chat assistant' : 'Open CarePilot chat assistant');
    if (isOpen) {
      ensureWelcome();
      setTimeout(function () { input.focus(); }, 280);
    }
  }

  fab.addEventListener('click', togglePanel);

  // ── Send message ───────────────────────────────────────────────────────
  function handleSend() {
    var text = input.value.trim();
    if (!text) return;
    addUserBubble(text);
    input.value = '';
    sendBtn.disabled = true;

    // Fixed placeholder reply (no AI yet)
   
    // Temporary rule-based reply
    var question = text.toLowerCase();
    var reply = '';

    if (question.includes('hospital') || question.includes('facility')) {
      reply = 'I can help you explore healthcare facilities. Open the Find Care section to browse available hospitals and compare your options.';
    } else if (question.includes('cost') || question.includes('price') || question.includes('afford')) {
      reply = 'I can help you estimate healthcare expenses. Open the Cost Estimator and select a treatment to explore estimated costs. Actual prices may vary by hospital.';
    } else if (question.includes('scheme') || question.includes('government') || question.includes('insurance')) {
      reply = 'You may have options through government healthcare schemes or insurance. Explore the schemes and insurance sections, and verify eligibility and coverage with the relevant provider.';
    } else if (question.includes('hello') || question.includes('hi') || question.includes('hey')) {
      reply = 'Hello! I’m CarePilot. I can help you explore hospitals, understand estimated treatment costs, and learn about healthcare schemes. What would you like help with?';
    } else {
      reply = 'I’m CarePilot, your healthcare cost assistant. I can help you explore hospitals, estimated treatment expenses, insurance, and government schemes. Try asking about one of these topics.';
    }

    showTypingThenReply(reply);

  }

  sendBtn.addEventListener('click', handleSend);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  });
  input.addEventListener('input', function () {
    sendBtn.disabled = input.value.trim().length === 0;
  });

  // ── Close on Escape ────────────────────────────────────────────────────
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) togglePanel();
  });

})();
