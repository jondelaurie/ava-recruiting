/**
 * UpSkillU Recruiting SaaS — Reusable Dynamic Full-Match & Veo Film Strip
 *
 * Reads live `recruiting.player_match_videos` for `window.PLAYER_SLUG` (default: 'ava-delaurie').
 * - When a match has a `veo_url` (or `youtube_url`), automatically injects:
 *     1) Inline "🎥 Full Match (Veo) ↗" / "▶ Highlights ↗" badge next to that game in the schedule table
 *     2) A sleek "Latest Full Game Film" bar directly below the YouTube Highlights player
 * - Stays completely hidden while no live links exist so coaches never see empty placeholders.
 */
(function () {
  const SUPABASE_URL = "https://osrsuvmwbnlvdiearfce.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zcnN1dm13Ym5sdmRpZWFyZmNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxODIxOTUsImV4cCI6MjA5MTc1ODE5NX0.Wvn-HYb4d4xEcE1h2hNcyP-GyNlYVj3Nu2DUHguxBrQ";
  const PLAYER_SLUG = (window.PLAYER_SLUG || "ava-delaurie").trim();

  function injectStyles() {
    if (document.getElementById("match-videos-styles")) return;
    const style = document.createElement("style");
    style.id = "match-videos-styles";
    style.textContent = `
      .mv-inline-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-left: 6px;
        padding: 2px 8px;
        border-radius: 10px;
        font-family: 'Orbitron', sans-serif;
        font-size: 9.5px;
        font-weight: 700;
        text-decoration: none;
        letter-spacing: 0.3px;
        vertical-align: middle;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .mv-inline-pill:hover { transform: translateY(-1px); }
      .mv-pill-veo {
        background: rgba(16, 185, 129, 0.18);
        color: #34d399;
        border: 1px solid #34d399;
      }
      .mv-pill-yt {
        background: rgba(252, 108, 47, 0.2);
        color: #fc6c2f;
        border: 1px solid #fc6c2f;
      }
      .mv-strip {
        margin-top: 16px;
        background: #1b1c31;
        border: 2px solid #fc6c2f;
        border-radius: 14px;
        padding: 14px 16px;
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.28);
      }
      .mv-strip-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: pointer;
        user-select: none;
      }
      .mv-strip-right {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .mv-toggle-icon {
        font-size: 16px;
        color: #fc6c2f;
        transition: transform 0.3s ease;
        font-weight: bold;
        line-height: 1;
      }
      .mv-strip-title {
        font-family: 'Orbitron', sans-serif;
        font-size: 13px;
        font-weight: 800;
        color: #ffffff;
        margin: 0;
        display: flex;
        align-items: center;
        gap: 7px;
      }
      .mv-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #34d399;
        box-shadow: 0 0 8px #34d399;
        display: inline-block;
      }
      .mv-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .mv-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
      }
      .mv-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .mv-match-title {
        font-size: 13px;
        font-weight: 700;
        color: #ffffff;
      }
      .mv-match-sub {
        font-size: 11.5px;
        color: #72bcec;
      }
      .mv-match-notes {
        font-size: 11.5px;
        color: #e2e8f0;
        margin-top: 3px;
        line-height: 1.45;
      }
      .mv-btn-group {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .mv-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 7px 12px;
        border-radius: 10px;
        font-family: 'Orbitron', sans-serif;
        font-size: 10.5px;
        font-weight: 700;
        text-decoration: none;
        transition: transform 0.15s ease;
      }
      .mv-btn:hover { transform: translateY(-1px); }
      .mv-btn-veo {
        background: #10b981;
        color: #0b1324;
      }
      .mv-btn-yt {
        background: #fc6c2f;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  const MATCH_NOTES_FALLBACK = {
    "2026-12-07": "Ava DeLaurie #17 - Holding Mid | Time In: 31:17 - Half | Attacking Mid | In 65:20 - Out 92:55",
    "2026-12-05": "Ava DeLaurie #17 - Attacking Mid | Time In: 31:06 - Half | Start 2nd Half 61:44 - Out 78:29 | In 86:40 - End"
  };

  function formatShortDate(isoDate) {
    if (!isoDate) return "";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[parseInt(parts[1], 10) - 1] || parts[1]} ${parseInt(parts[2], 10)}`;
  }

  function renderMatchVideos(matches) {
    const liveMatches = (matches || []).filter(m => (m.veo_url && m.veo_url.trim()) || (m.youtube_url && m.youtube_url.trim()));
    if (!liveMatches.length) return;

    injectStyles();

    // 1. Inject inline badges next to matching [data-match-date] schedule rows if present
    for (const m of liveMatches) {
      const slot = document.querySelector(`[data-match-video="${m.match_date}"]`);
      if (slot && !slot.dataset.mvRendered) {
        slot.dataset.mvRendered = "1";
        if (m.youtube_url) {
          slot.insertAdjacentHTML(
            "beforeend",
            ` <a href="${m.youtube_url}" target="_blank" rel="noopener noreferrer" class="mv-inline-pill mv-pill-yt" onclick="if(window.trackButtonEvent) trackButtonEvent('Match YT: ${m.match_date}');">▶ Highlights ↗</a>`
          );
        }
        if (m.veo_url) {
          slot.insertAdjacentHTML(
            "beforeend",
            ` <a href="${m.veo_url}" target="_blank" rel="noopener noreferrer" class="mv-inline-pill mv-pill-veo" onclick="if(window.trackButtonEvent) trackButtonEvent('Match Veo: ${m.match_date}');">🎥 Full Match (Veo) ↗</a>`
          );
        }
      }
    }

    // 2. Render "Latest Full Unedited Game Film" strip right under the Highlights player
    const mount = document.getElementById("latest-match-videos-mount");
    if (!mount) return;
    mount.innerHTML = `
      <div class="mv-strip">
        <div id="mv-strip-toggle" class="mv-strip-header" role="button" tabindex="0" aria-expanded="false" title="Click to toggle full unedited game film">
          <h4 class="mv-strip-title"><span class="mv-live-dot"></span> Latest Full Unedited Game Film</h4>
          <span class="mv-strip-right">
            <span style="font-size:11px;color:#94a3b8;">Auto-updated as matches upload</span>
            <span id="mv-toggle-icon" class="mv-toggle-icon">▼</span>
          </span>
        </div>
        <div id="mv-list-content" class="mv-list" style="display: none; margin-top: 12px;">
          ${liveMatches.map(m => {
            const notes = (m.match_notes && m.match_notes.trim()) || MATCH_NOTES_FALLBACK[m.match_date] || "";
            return `
            <div class="mv-card">
              <div class="mv-meta">
                <span class="mv-match-title">${m.event_name} — vs ${m.opponent || "Showcase Opponent"}</span>
                <span class="mv-match-sub">${formatShortDate(m.match_date)}${m.kickoff_time ? " · " + m.kickoff_time : ""}${m.field_label ? " · " + m.field_label : ""}</span>
                ${notes ? `<span class="mv-match-notes">${notes}</span>` : ""}
              </div>
              <div class="mv-btn-group">
                ${m.veo_url ? `<a href="${m.veo_url}" target="_blank" rel="noopener noreferrer" class="mv-btn mv-btn-veo" onclick="if(window.trackButtonEvent) trackButtonEvent('Veo Full Match: ${m.match_date}');">🎥 Watch Full Match (Veo) ↗</a>` : ""}
                ${m.youtube_url ? `<a href="${m.youtube_url}" target="_blank" rel="noopener noreferrer" class="mv-btn mv-btn-yt" onclick="if(window.trackButtonEvent) trackButtonEvent('YouTube Highlights: ${m.match_date}');">▶ Edited Highlights ↗</a>` : ""}
              </div>
            </div>
          `;
          }).join("")}
        </div>
      </div>
    `;

    const toggleEl = document.getElementById("mv-strip-toggle");
    const listEl = document.getElementById("mv-list-content");
    const iconEl = document.getElementById("mv-toggle-icon");
    if (toggleEl && listEl && iconEl) {
      const toggleFilm = () => {
        const isClosed = listEl.style.display === "none" || listEl.style.display === "";
        listEl.style.display = isClosed ? "flex" : "none";
        iconEl.style.transform = isClosed ? "rotate(180deg)" : "rotate(0deg)";
        toggleEl.setAttribute("aria-expanded", isClosed ? "true" : "false");
      };
      toggleEl.addEventListener("click", toggleFilm);
      toggleEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleFilm();
        }
      });
    }
  }

  async function init() {
    // Allow local test preview via window.__MOCK_MATCH_VIDEOS__
    if (Array.isArray(window.__MOCK_MATCH_VIDEOS__)) {
      renderMatchVideos(window.__MOCK_MATCH_VIDEOS__);
      return;
    }
    try {
      const url = `${SUPABASE_URL}/rest/v1/player_match_videos?player_slug=eq.${encodeURIComponent(PLAYER_SLUG)}&order=match_date.desc&limit=20`;
      const res = await fetch(url, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Accept-Profile": "recruiting"
        }
      });
      if (!res.ok) return;
      const rows = await res.json();
      renderMatchVideos(rows);
    } catch {
      // Fail silently if offline or table not yet created
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
