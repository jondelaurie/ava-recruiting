/**
 * UpSkillU Recruiting SaaS — Reusable 2-Layer Match Alerts Module
 *
 * Layer 1 (Free, Zero-Friction): 1-tap "🔔 Remind Me" .ics calendar downloads
 *   - Built-in 30-min AND 15-min phone alerts (VALARM)
 *   - Exact Field GPS Walking Pin (Google + Apple Maps) & Player #17 details
 *   - Supports individual game .ics AND "Add All Games (.ics)"
 *
 * Layer 2 (Live Alerts Opt-In): "🔔 Get Live Alerts" modal
 *   - Coach subscribes with email (+ optional cell) for kickoff, field changes, and Veo film drops
 *   - Saves to `recruiting.coach_alerts` in Supabase AND sends instant Slack notification to parent/player
 */
(function () {
  const SUPABASE_URL = "https://osrsuvmwbnlvdiearfce.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zcnN1dm13Ym5sdmRpZWFyZmNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxODIxOTUsImV4cCI6MjA5MTc1ODE5NX0.Wvn-HYb4d4xEcE1h2hNcyP-GyNlYVj3Nu2DUHguxBrQ";
  const SLACK_API_ENDPOINT = "https://upskillu.io/api/feedback";
  const PLAYER_SLUG = (window.PLAYER_SLUG || "ava-delaurie").trim();
  const PLAYER_NAME = (window.PLAYER_NAME || "Ava DeLaurie #17").trim();
  const PORTAL_URL = window.location.origin && window.location.origin.startsWith("http")
    ? window.location.origin + "/"
    : "https://ad7-avadelaurie-2028-soccer.com/";

  function icsEscape(str = "") {
    return String(str)
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  function toIcsUtc(dateObj) {
    const pad = (n) => String(n).padStart(2, "0");
    return (
      dateObj.getUTCFullYear() +
      pad(dateObj.getUTCMonth() + 1) +
      pad(dateObj.getUTCDate()) +
      "T" +
      pad(dateObj.getUTCHours()) +
      pad(dateObj.getUTCMinutes()) +
      "00Z"
    );
  }

  function buildVEvent(ev) {
    // ev.startIso e.g. '2026-12-05T14:00:00-08:00'
    const start = new Date(ev.startIso);
    const end = new Date(start.getTime() + (ev.durationMin || 90) * 60000);
    const now = new Date();
    const walkUrl = ev.lat && ev.lng
      ? `https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}&travelmode=walking`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.address || ev.venue)}`;
    const appleUrl = ev.lat && ev.lng
      ? `https://maps.apple.com/?daddr=${ev.lat},${ev.lng}&dirflg=w`
      : "";
    const summary = `${PLAYER_NAME} — ${ev.team || "Showcase"} vs ${ev.opponent} (${ev.field})`;
    const location = `${ev.venue} - ${ev.field}, ${ev.address || ""}`.trim();
    const descLines = [
      `Player: ${PLAYER_NAME}`,
      `Event: ${ev.event}`,
      `Match: ${ev.team || ""} vs ${ev.opponent}`,
      `Field: ${ev.venue} — ${ev.field}`,
      `Walk to Field (Google Maps): ${walkUrl}`,
      appleUrl ? `Walk to Field (Apple Maps): ${appleUrl}` : "",
      `Player Portal & Highlights: ${PORTAL_URL}`
    ].filter(Boolean).join("\n");

    const lines = [
      "BEGIN:VEVENT",
      `UID:${PLAYER_SLUG}-${ev.startIso.replace(/[^0-9]/g, "")}-${(ev.field || "f").replace(/\s+/g, "")}@ad7-avadelaurie-2028-soccer.com`,
      `DTSTAMP:${toIcsUtc(now)}`,
      `DTSTART:${toIcsUtc(start)}`,
      `DTEND:${toIcsUtc(end)}`,
      `SUMMARY:${icsEscape(summary)}`,
      `LOCATION:${icsEscape(location)}`,
      `DESCRIPTION:${icsEscape(descLines)}`,
      ev.lat && ev.lng ? `GEO:${ev.lat};${ev.lng}` : null,
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(`30 min to kickoff: ${PLAYER_NAME} on ${ev.field} (${ev.venue})`)}`,
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:-PT15M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(`15 min to kickoff: ${PLAYER_NAME} on ${ev.field} — tap event for walking pin`)}`,
      "END:VALARM",
      "END:VEVENT"
    ].filter(Boolean);
    return lines.join("\r\n");
  }

  function buildIcsCalendar(events) {
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//UpSkillU Recruiting//Match Alerts//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      ...events.map(buildVEvent),
      "END:VCALENDAR",
      ""
    ].join("\r\n");
  }

  function downloadIcs(events, filename) {
    const icsContent = buildIcsCalendar(events);
    window.__LAST_GENERATED_ICS__ = icsContent; // for verification/testing
    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function readEventFromEl(el) {
    return {
      event: el.dataset.event || "Showcase",
      team: el.dataset.team || "Rangers FC GA 08/09",
      opponent: el.dataset.opponent || "Opponent",
      venue: el.dataset.venue || "",
      field: el.dataset.field || "",
      address: el.dataset.address || "",
      startIso: el.dataset.start || "",
      lat: el.dataset.lat || "",
      lng: el.dataset.lng || ""
    };
  }

  function injectStyles() {
    if (document.getElementById("match-alerts-styles")) return;
    const style = document.createElement("style");
    style.id = "match-alerts-styles";
    style.textContent = `
      .ma-remind-btn {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        margin-left: 6px;
        padding: 2px 7px;
        border-radius: 10px;
        background: rgba(252, 108, 47, 0.16);
        color: #fc6c2f;
        border: 1px solid rgba(252, 108, 47, 0.75);
        font-family: 'Orbitron', sans-serif;
        font-size: 9px;
        font-weight: 700;
        cursor: pointer;
        vertical-align: middle;
        transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
      }
      .ma-remind-btn:hover {
        background: #fc6c2f;
        color: #ffffff;
        transform: translateY(-1px);
      }
      .ma-toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        justify-content: flex-end;
      }
      .ma-bar-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 12px;
        border-radius: 10px;
        font-family: 'Orbitron', sans-serif;
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .ma-bar-btn:hover { transform: translateY(-1px); }
      .ma-bar-primary {
        background: #fc6c2f;
        color: #ffffff;
        border: 1.5px solid #fc6c2f;
        box-shadow: 0 4px 12px rgba(252, 108, 47, 0.35);
      }
      .ma-bar-secondary {
        background: #272947;
        color: #72bcec;
        border: 1.5px solid #72bcec;
      }
      .ma-overlay {
        position: fixed;
        inset: 0;
        background: rgba(11, 13, 28, 0.82);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        z-index: 10060;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
      }
      .ma-overlay.open { display: flex; }
      .ma-modal {
        width: 100%;
        max-width: 440px;
        background: #1b1c31;
        border: 2.5px solid #fc6c2f;
        border-radius: 18px;
        overflow: hidden;
        color: #ffffff;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .ma-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 15px 18px;
        background: linear-gradient(135deg, #141628 0%, #202342 100%);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      .ma-title {
        font-family: 'Orbitron', sans-serif;
        font-size: 15px;
        font-weight: 800;
        margin: 0;
      }
      .ma-close {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #ffffff;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        font-size: 18px;
        cursor: pointer;
      }
      .ma-close:hover { background: #fc6c2f; border-color: #fc6c2f; }
      .ma-body { padding: 16px 18px 18px; }
      .ma-input {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 12px;
        margin-bottom: 10px;
        border-radius: 10px;
        border: 1.5px solid rgba(255, 255, 255, 0.16);
        background: #121426;
        color: #ffffff;
        font-size: 13.5px;
        outline: none;
      }
      .ma-input:focus { border-color: #fc6c2f; }
      .ma-checks {
        display: flex;
        flex-direction: column;
        gap: 7px;
        margin: 4px 0 14px;
        font-size: 13px;
        color: #e2e8f0;
      }
      .ma-checks label {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
      }
      .ma-checks input[type="checkbox"] {
        accent-color: #fc6c2f;
        width: 16px;
        height: 16px;
      }
      .ma-submit {
        width: 100%;
        padding: 12px;
        border: none;
        border-radius: 12px;
        background: #fc6c2f;
        color: #ffffff;
        font-family: 'Orbitron', sans-serif;
        font-size: 12.5px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 6px 16px rgba(252, 108, 47, 0.35);
      }
      .ma-submit:disabled { opacity: 0.6; cursor: wait; }
      .ma-expect {
        font-size: 12px;
        color: #94a3b8;
        background: rgba(255, 255, 255, 0.04);
        border-left: 3px solid #72bcec;
        padding: 8px 10px;
        border-radius: 6px;
        margin: 0 0 12px 0;
        line-height: 1.4;
      }
      .ma-cal-stack {
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .ma-cal-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        box-sizing: border-box;
        padding: 11px 14px;
        border-radius: 11px;
        font-family: 'Orbitron', sans-serif;
        font-size: 11.5px;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        border: 1.5px solid transparent;
        transition: transform 0.15s ease;
      }
      .ma-cal-btn:hover { transform: translateY(-1px); }
      .ma-cal-gcal {
        background: #272947;
        color: #72bcec;
        border-color: #72bcec;
      }
      .ma-cal-ics {
        background: #fc6c2f;
        color: #ffffff;
        box-shadow: 0 6px 16px rgba(252, 108, 47, 0.35);
      }
      .ma-cal-mini-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      .ma-cal-mini {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 6px;
        border-radius: 9px;
        background: #272947;
        color: #72bcec;
        border: 1px solid rgba(114, 188, 236, 0.55);
        font-size: 11px;
        font-weight: 700;
        text-decoration: none;
        text-align: center;
      }
      .ma-cal-mini:hover { background: #333763; }
      .ma-status {
        margin-top: 10px;
        font-size: 12.5px;
        text-align: center;
        min-height: 18px;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureAlertModal() {
    let ov = document.getElementById("ma-alert-overlay");
    if (ov) return ov;
    ov = document.createElement("div");
    ov.id = "ma-alert-overlay";
    ov.className = "ma-overlay";
    ov.innerHTML = `
      <div class="ma-modal" role="dialog" aria-modal="true" aria-labelledby="ma-title">
        <div class="ma-header">
          <div>
            <h3 id="ma-title" class="ma-title">🔔 Get Live Game Alerts</h3>
            <p style="margin:3px 0 0;font-size:12px;color:#72bcec;">Kickoff reminders, field changes &amp; new game film</p>
          </div>
          <button type="button" class="ma-close" id="ma-close-btn" aria-label="Close alerts modal">&times;</button>
        </div>
        <form id="ma-alert-form" class="ma-body">
          <input type="text" id="ma-name-school" class="ma-input" placeholder="Your Name &amp; Program / School" required>
          <input type="email" id="ma-email" class="ma-input" placeholder="Coach Email (for instant alerts)" required>
          <input type="tel" id="ma-phone" class="ma-input" placeholder="Optional Cell # (for quick sideline text)">
          <div class="ma-checks">
            <label><input type="checkbox" id="ma-chk-kickoff" checked> Kickoff reminders (with exact field GPS pin)</label>
            <label><input type="checkbox" id="ma-chk-changes" checked> Last-minute field or time changes</label>
            <label><input type="checkbox" id="ma-chk-film" checked> Notify me when full match film / highlights post</label>
          </div>
          <p class="ma-expect">Only for Ava's games — field/time changes, kickoff reminders, or new game film. Zero spam; reply STOP anytime.</p>
          <button type="submit" id="ma-submit-btn" class="ma-submit">Subscribe to Live Alerts →</button>
          <div id="ma-status" class="ma-status"></div>
        </form>
      </div>
    `;
    document.body.appendChild(ov);

    ov.addEventListener("click", (e) => {
      if (e.target === ov) ov.classList.remove("open");
    });
    document.getElementById("ma-close-btn").addEventListener("click", () => {
      ov.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") ov.classList.remove("open");
    });

    document.getElementById("ma-alert-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("ma-submit-btn");
      const status = document.getElementById("ma-status");
      const nameSchool = document.getElementById("ma-name-school").value.trim();
      const email = document.getElementById("ma-email").value.trim().toLowerCase();
      const phone = document.getElementById("ma-phone").value.trim() || null;
      const alert_kickoff = document.getElementById("ma-chk-kickoff").checked;
      const alert_changes = document.getElementById("ma-chk-changes").checked;
      const alert_film = document.getElementById("ma-chk-film").checked;

      btn.disabled = true;
      btn.textContent = "Subscribing...";
      status.style.color = "#72bcec";
      status.textContent = "";

      const payload = {
        player_slug: PLAYER_SLUG,
        event_name: "GA Winter Showcase",
        coach_name: nameSchool,
        school_name: nameSchool,
        email,
        phone,
        alert_kickoff,
        alert_changes,
        alert_film
      };

      let saved = false;
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/coach_alerts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Profile": "recruiting",
            Prefer: "return=minimal"
          },
          body: JSON.stringify(payload)
        });
        // 201 Created or 409 Conflict (already subscribed) both count as subscribed!
        if (res.ok || res.status === 409) saved = true;
      } catch {}

      // Also notify Ava & Jon immediately on Slack so they know a coach is tracking Ava!
      try {
        await fetch(SLACK_API_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "Ava Portal — Live Game Alert Opt-In",
            category: "Coach Alert Subscription",
            name: nameSchool,
            contact: phone ? `${email} | ${phone}` : email,
            message: `Coach subscribed to live alerts for ${PLAYER_NAME}: kickoff=${alert_kickoff}, field_changes=${alert_changes}, film=${alert_film}`
          })
        });
        saved = true;
      } catch {}

      btn.disabled = false;
      btn.textContent = "Subscribe to Live Alerts →";

      if (saved) {
        status.style.color = "#34d399";
        status.textContent = "✓ You're subscribed! You'll get field changes, kickoff & film alerts.";
        if (typeof window.trackButtonEvent === "function") {
          window.trackButtonEvent(`Live Alert Opt-In: ${nameSchool}`);
        }
        setTimeout(() => {
          document.getElementById("ma-alert-form").reset();
        }, 1200);
      } else {
        status.style.color = "#f87171";
        status.textContent = "Could not connect right now — please try again or use Contact.";
      }
    });

    return ov;
  }

  function buildGoogleCalUrl(ev) {
    const start = new Date(ev.startIso);
    const end = new Date(start.getTime() + (ev.durationMin || 90) * 60000);
    const walkUrl = ev.lat && ev.lng
      ? `https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}&travelmode=walking`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.address || ev.venue)}`;
    const text = `${PLAYER_NAME} — ${ev.team || "Showcase"} vs ${ev.opponent} (${ev.field})`;
    const location = `${ev.venue} - ${ev.field}, ${ev.address || ""}`.trim();
    const details = [
      `Player: ${PLAYER_NAME}`,
      `Event: ${ev.event}`,
      `Field: ${ev.venue} — ${ev.field}`,
      `Walk to Field (GPS Pin): ${walkUrl}`,
      `Highlights & Portal: ${PORTAL_URL}`
    ].join("\n");
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text,
      dates: `${toIcsUtc(start)}/${toIcsUtc(end)}`,
      location,
      details
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function ensureCalendarModal() {
    let ov = document.getElementById("ma-cal-overlay");
    if (ov) return ov;
    ov = document.createElement("div");
    ov.id = "ma-cal-overlay";
    ov.className = "ma-overlay";
    ov.innerHTML = `
      <div class="ma-modal" role="dialog" aria-modal="true" aria-labelledby="ma-cal-title">
        <div class="ma-header">
          <div>
            <h3 id="ma-cal-title" class="ma-title">📅 Add to Calendar</h3>
            <p id="ma-cal-sub" style="margin:3px 0 0;font-size:12px;color:#72bcec;"></p>
          </div>
          <button type="button" class="ma-close" id="ma-cal-close" aria-label="Close calendar picker">&times;</button>
        </div>
        <div class="ma-body">
          <p class="ma-expect">Includes automatic <strong>30-min &amp; 15-min phone alerts</strong>, Ava #17 details, and direct <strong>walking GPS pins</strong> to each field.</p>
          <div id="ma-cal-actions" class="ma-cal-stack"></div>
          <div id="ma-cal-status" class="ma-status"></div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => { if (e.target === ov) ov.classList.remove("open"); });
    document.getElementById("ma-cal-close").addEventListener("click", () => ov.classList.remove("open"));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") ov.classList.remove("open"); });
    return ov;
  }

  function openCalendarPicker(singleEv) {
    injectStyles();
    const ov = ensureCalendarModal();
    const allBtns = [...document.querySelectorAll(".ma-remind-btn")];
    const events = singleEv ? [singleEv] : allBtns.map(readEventFromEl);
    if (!events.length) return;

    const titleEl = document.getElementById("ma-cal-title");
    const subEl = document.getElementById("ma-cal-sub");
    const actionsEl = document.getElementById("ma-cal-actions");
    const statusEl = document.getElementById("ma-cal-status");
    statusEl.textContent = "";

    if (singleEv) {
      titleEl.textContent = `📅 ${singleEv.field} — Add to Calendar`;
      subEl.textContent = `${singleEv.event} · vs ${singleEv.opponent}`;
      const gcalUrl = buildGoogleCalUrl(singleEv);
      actionsEl.innerHTML = `
        <a href="${gcalUrl}" target="_blank" rel="noopener noreferrer" class="ma-cal-btn ma-cal-gcal" id="ma-gcal-single">📆 Google Calendar (1-Tap) ↗</a>
        <button type="button" class="ma-cal-btn ma-cal-ics" id="ma-ics-trigger">🍎 Apple / Outlook Calendar</button>
      `;
    } else {
      titleEl.textContent = `📅 Add All ${events.length} Games`;
      subEl.textContent = `GA Winter Showcase · Surf Sports Park (Del Mar, CA)`;
      const shortLabels = ["Sat Dec 5 (F2)", "Mon Dec 7 (F6)", "Tue Dec 8 (F4)"];
      actionsEl.innerHTML = `
        <button type="button" class="ma-cal-btn ma-cal-ics" id="ma-ics-trigger">🍎 Apple / Outlook (All ${events.length} Games in 1 Tap)</button>
        <div style="font-size:11.5px;color:#94a3b8;text-align:center;margin-top:4px;">Or add individually to Google Calendar:</div>
        <div class="ma-cal-mini-row">
          ${events.map((ev, idx) => `<a href="${buildGoogleCalUrl(ev)}" target="_blank" rel="noopener noreferrer" class="ma-cal-mini">📆 ${shortLabels[idx] || ev.field}</a>`).join("")}
        </div>
      `;
    }

    document.getElementById("ma-ics-trigger").addEventListener("click", () => {
      const fname = singleEv
        ? `${PLAYER_SLUG}-${(singleEv.field || "game").toLowerCase().replace(/\s+/g, "-")}.ics`
        : `${PLAYER_SLUG}-ga-winter-showcase-schedule.ics`;
      downloadIcs(events, fname);
      statusEl.style.color = "#34d399";
      statusEl.textContent = "✓ Calendar file downloaded — tap it to open & save with 30m/15m alerts.";
      if (typeof window.trackButtonEvent === "function") {
        window.trackButtonEvent(singleEv ? `Calendar (.ics): ${singleEv.field}` : "Calendar (.ics): All 3 Games");
      }
    });

    ov.classList.add("open");
  }

  window.openCalendarPicker = openCalendarPicker;

  window.openMatchAlertsModal = function () {
    injectStyles();
    ensureAlertModal().classList.add("open");
  };

  window.downloadAllShowcaseIcs = function () {
    openCalendarPicker(null);
  };

  document.addEventListener("DOMContentLoaded", () => {
    injectStyles();
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".ma-remind-btn");
      if (!btn) return;
      e.preventDefault();
      openCalendarPicker(readEventFromEl(btn));
    });
  });
})();
