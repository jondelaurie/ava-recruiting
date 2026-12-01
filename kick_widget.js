/**
 * kick_widget.js
 * Floating soccer ball contact widget ("Kick it with Ava") for Ava's Recruiting Portal.
 * Dispatches coach inquiries simultaneously to Slack (/api/feedback) and email (FormSubmit).
 */
(function () {
  'use strict';

  if (document.getElementById('kick-ava-btn')) return;

  const SLACK_ENDPOINT = 'https://upskillucrmdashboard-git-master-up-skill-u.vercel.app/api/feedback';
  const EMAIL_ENDPOINT = 'https://formsubmit.co/ajax/avadelaurie.ad7@ad7-avadelaurie-2028-soccer.com';

  const soccerBallSvg = `
    <svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">
      <defs>
        <radialGradient id="ballShade" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="72%" stop-color="#e2e8f0"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#ballShade)" stroke="#1b1c31" stroke-width="2.5"/>
      <polygon points="32,20 42,27 38,39 26,39 22,27" fill="#1b1c31"/>
      <polygon points="32,2 40,8 37,14 27,14 24,8" fill="#1b1c31"/>
      <polygon points="58,18 61,29 53,33 48,25 52,16" fill="#1b1c31"/>
      <polygon points="6,18 12,16 16,25 11,33 3,29" fill="#1b1c31"/>
      <polygon points="48,47 55,49 50,58 41,58 40,51" fill="#1b1c31"/>
      <polygon points="16,47 24,51 23,58 14,58 9,49" fill="#1b1c31"/>
      <g stroke="#1b1c31" stroke-width="2" stroke-linecap="round">
        <line x1="32" y1="20" x2="32" y2="14"/>
        <line x1="42" y1="27" x2="48" y2="25"/>
        <line x1="22" y1="27" x2="16" y2="25"/>
        <line x1="38" y1="39" x2="42" y2="49"/>
        <line x1="26" y1="39" x2="22" y2="49"/>
      </g>
    </svg>
  `;

  const style = document.createElement('style');
  style.id = 'kick-ava-styles';
  style.textContent = `
    #kick-ava-btn {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 78px;
      height: 78px;
      border-radius: 50%;
      background: linear-gradient(135deg, #1b1c31 0%, #272947 100%);
      border: 3px solid #fc6c2f;
      box-shadow: 0 10px 28px rgba(252, 108, 47, 0.4), 0 4px 12px rgba(0, 0, 0, 0.3);
      cursor: pointer;
      z-index: 2147483646 !important;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
      padding: 0;
      user-select: none;
    }
    #kick-ava-btn:hover {
      transform: scale(1.09) rotate(-10deg);
      box-shadow: 0 14px 34px rgba(252, 108, 47, 0.55), 0 4px 14px rgba(0, 0, 0, 0.35);
    }
    #kick-ava-btn:active {
      transform: scale(0.95);
    }
    #kick-ava-btn svg {
      pointer-events: none;
      filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.3));
    }
    #kick-ava-tooltip {
      position: absolute;
      right: 90px;
      top: 50%;
      transform: translateY(-50%) translateX(6px);
      background: #1b1c31;
      color: #ffffff;
      border: 2px solid #fc6c2f;
      font-family: 'Orbitron', sans-serif;
      font-size: 12px;
      font-weight: 700;
      padding: 8px 14px;
      border-radius: 20px;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s ease, transform 0.2s ease;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
    }
    #kick-ava-btn:hover #kick-ava-tooltip {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }

    #kick-ava-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(3px);
      z-index: 2147483645 !important;
      display: none;
    }
    #kick-ava-backdrop.is-open {
      display: block;
    }

    #kick-ava-modal {
      position: fixed;
      bottom: 114px;
      right: 24px;
      width: 370px;
      max-width: calc(100vw - 32px);
      background: #1b1c31;
      border-radius: 18px;
      border: 2px solid #fc6c2f;
      box-shadow: 0 24px 50px rgba(0, 0, 0, 0.45);
      z-index: 2147483647 !important;
      display: none;
      flex-direction: column;
      overflow: hidden;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #ffffff;
      animation: kickPop 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes kickPop {
      0% { opacity: 0; transform: translateY(14px) scale(0.96); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    #kick-ava-modal.is-open {
      display: flex;
    }

    .kick-header {
      padding: 16px 18px;
      background: #141628;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .kick-header-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .kick-header-left svg {
      width: 34px;
      height: 34px;
      flex-shrink: 0;
    }
    .kick-title {
      font-family: 'Orbitron', sans-serif;
      font-size: 15px;
      font-weight: 800;
      color: #ffffff;
    }
    .kick-sub {
      font-size: 11px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .kick-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 22px;
      line-height: 1;
      cursor: pointer;
      width: 30px;
      height: 30px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s, color 0.15s;
    }
    .kick-close:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }

    .kick-body {
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .kick-pills {
      display: flex;
      gap: 6px;
    }
    .kick-pill {
      flex: 1;
      padding: 7px 4px;
      font-size: 11px;
      font-weight: 700;
      text-align: center;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #141628;
      color: #cbd5e1;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .kick-pill:hover {
      border-color: #72bcec;
      color: #ffffff;
    }
    .kick-pill.active {
      background: #fc6c2f;
      border-color: #fc6c2f;
      color: #ffffff;
    }
    .kick-input, .kick-textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: #141628;
      color: #ffffff;
      font-size: 13px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .kick-input::placeholder, .kick-textarea::placeholder {
      color: #94a3b8;
    }
    .kick-input:focus, .kick-textarea:focus {
      border-color: #fc6c2f;
      box-shadow: 0 0 0 3px rgba(252, 108, 47, 0.2);
    }
    .kick-textarea {
      min-height: 82px;
      resize: vertical;
      line-height: 1.4;
    }
    .kick-submit {
      width: 100%;
      padding: 11px;
      border-radius: 10px;
      border: none;
      background: linear-gradient(135deg, #fc6c2f 0%, #e5581c 100%);
      color: #ffffff;
      font-family: 'Orbitron', sans-serif;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(252, 108, 47, 0.35);
      transition: transform 0.15s, opacity 0.15s;
    }
    .kick-submit:hover {
      transform: translateY(-1px);
      opacity: 0.96;
    }
    .kick-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }
    .kick-direct {
      font-size: 11.5px;
      color: #94a3b8;
      text-align: center;
      line-height: 1.5;
      padding-top: 4px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .kick-direct a {
      color: #72bcec;
      text-decoration: none;
      font-weight: 600;
    }
    .kick-direct a:hover {
      text-decoration: underline;
    }

    .kick-success {
      padding: 28px 20px;
      text-align: center;
      display: none;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .kick-success.is-visible {
      display: flex;
    }
    .kick-success-title {
      font-family: 'Orbitron', sans-serif;
      font-size: 16px;
      font-weight: 800;
      color: #ffffff;
    }
    .kick-success-desc {
      font-size: 13px;
      color: #cbd5e1;
      line-height: 1.5;
    }

    @media (max-width: 640px) {
      #kick-ava-btn {
        width: 64px;
        height: 64px;
        bottom: 18px;
        right: 16px;
      }
      #kick-ava-btn svg {
        width: 44px;
        height: 44px;
      }
      #kick-ava-modal {
        bottom: 92px;
        right: 16px;
      }
    }
  `;
  document.head.appendChild(style);

  const backdrop = document.createElement('div');
  backdrop.id = 'kick-ava-backdrop';

  const btn = document.createElement('button');
  btn.id = 'kick-ava-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Kick it with Ava');
  btn.innerHTML = `${soccerBallSvg}<span id="kick-ava-tooltip">Kick it with Ava</span>`;

  const modal = document.createElement('div');
  modal.id = 'kick-ava-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Kick it with Ava');
  modal.innerHTML = `
    <div class="kick-header">
      <div class="kick-header-left">
        ${soccerBallSvg}
        <div>
          <div class="kick-title">Kick it with Ava</div>
          <div class="kick-sub">Direct message to Ava &amp; Jon (Class of 2028)</div>
        </div>
      </div>
      <button type="button" class="kick-close" id="kick-close-btn" aria-label="Close">&times;</button>
    </div>

    <form id="kick-ava-form" class="kick-body">
      <div class="kick-pills">
        <button type="button" class="kick-pill active" data-topic="Recruiting Inquiry">Recruiting</button>
        <button type="button" class="kick-pill" data-topic="ID Camp / Visit">ID Camp / Visit</button>
        <button type="button" class="kick-pill" data-topic="Schedule / Film">Schedule / Film</button>
      </div>
      <input type="text" id="kick-name" class="kick-input" placeholder="Your Name &amp; Program / School" required>
      <input type="text" id="kick-contact" class="kick-input" placeholder="Email or Cell (so Ava/Jon can reply)" required>
      <textarea id="kick-msg" class="kick-textarea" placeholder="Send a note about recruiting, upcoming showcases, or film..." required></textarea>
      <button type="submit" id="kick-submit-btn" class="kick-submit">Send Message &rarr;</button>
      <div class="kick-direct">
        Or reach out directly:<br>
        <a href="mailto:avadelaurie.ad7@ad7-avadelaurie-2028-soccer.com">avadelaurie.ad7@ad7-avadelaurie-2028-soccer.com</a><br>
        Text Dad (Jon): <a href="sms:818-231-7920">(818) 231-7920</a>
      </div>
    </form>

    <div id="kick-ava-success" class="kick-success">
      ${soccerBallSvg}
      <div class="kick-success-title">Message Sent!</div>
      <div class="kick-success-desc">Delivered straight to Ava &amp; Jon via Slack and email. We'll follow up shortly.</div>
      <button type="button" id="kick-done-btn" class="kick-submit" style="max-width: 160px; margin-top: 6px;">Done</button>
    </div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(btn);
  document.body.appendChild(modal);

  let activeTopic = 'Recruiting Inquiry';
  const form = document.getElementById('kick-ava-form');
  const successView = document.getElementById('kick-ava-success');
  const submitBtn = document.getElementById('kick-submit-btn');
  const closeBtn = document.getElementById('kick-close-btn');
  const doneBtn = document.getElementById('kick-done-btn');
  const pills = modal.querySelectorAll('.kick-pill');

  function toggleModal(forceState) {
    const isOpen = typeof forceState === 'boolean' ? forceState : !modal.classList.contains('is-open');
    modal.classList.toggle('is-open', isOpen);
    backdrop.classList.toggle('is-open', isOpen);
    if (!isOpen) {
      setTimeout(() => {
        form.style.display = 'flex';
        successView.classList.remove('is-visible');
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Send Message &rarr;';
      }, 250);
    }
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = !modal.classList.contains('is-open');
    toggleModal(opening);
    if (opening && typeof window.trackButtonEvent === 'function') {
      window.trackButtonEvent('Kick It With Ava Open');
    }
  });

  backdrop.addEventListener('click', () => toggleModal(false));
  closeBtn.addEventListener('click', () => toggleModal(false));
  doneBtn.addEventListener('click', () => toggleModal(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) toggleModal(false);
  });

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      pills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      activeTopic = pill.getAttribute('data-topic');
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('kick-name').value.trim();
    const contact = document.getElementById('kick-contact').value.trim();
    const message = document.getElementById('kick-msg').value.trim();
    if (!message) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';

    const slackReq = fetch(SLACK_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'contact',
        name: `[Ava Recruiting - ${activeTopic}] ${name}`,
        email: contact,
        message: message,
        pageUrl: window.location.href
      })
    });

    const emailReq = fetch(EMAIL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: `[Kick it with Ava] ${activeTopic} from ${name}`,
        topic: activeTopic,
        name: name,
        contact: contact,
        message: message,
        pageUrl: window.location.href,
        _captcha: 'false'
      })
    });

    const results = await Promise.allSettled([slackReq, emailReq]);
    const ok = results.some((r) => r.status === 'fulfilled' && r.value && r.value.ok);

    if (!ok) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Error sending — try again';
      return;
    }

    if (typeof window.trackButtonEvent === 'function') {
      window.trackButtonEvent(`Kick It With Ava Sent: ${activeTopic}`);
    }

    form.style.display = 'none';
    successView.classList.add('is-visible');
    form.reset();

    setTimeout(() => {
      if (modal.classList.contains('is-open')) toggleModal(false);
    }, 4500);
  });
})();
