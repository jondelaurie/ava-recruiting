/**
 * UpSkillU Recruiting SaaS — Reusable Dynamic Field Geo-Locator Modal
 *
 * Resolution priority for any clickable [data-venue][data-field] link:
 *   1. Live Supabase `recruiting.venue_fields` (event-specific override first, then venue default)
 *   2. Embedded offline fallback registry (instant load even on spotty tournament cell service)
 *   3. Geocoded complex address fallback (works for ANY future unmapped venue automatically)
 */
(function () {
  const SUPABASE_URL = "https://osrsuvmwbnlvdiearfce.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zcnN1dm13Ym5sdmRpZWFyZmNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxODIxOTUsImV4cCI6MjA5MTc1ODE5NX0.Wvn-HYb4d4xEcE1h2hNcyP-GyNlYVj3Nu2DUHguxBrQ";

  // Offline / instant fallback pins (synced with recruiting.venue_fields)
  const LOCAL_FIELD_PINS = {
    "surf sports park|ga winter showcase|field 2": {
      lat: 32.98048, lng: -117.22915,
      address: "14989 Via De La Valle, Del Mar, CA 92014",
      notes: "West edge along El Camino Real — closest to West/North lot",
      map_pdf_url: "https://girlsacademyleague.com/wp-content/uploads/2026/11/GA-Winter-Surf-Park-TEAM-MAP.pdf"
    },
    "surf sports park|ga winter showcase|field 6": {
      lat: 32.97948, lng: -117.22725,
      address: "14989 Via De La Valle, Del Mar, CA 92014",
      notes: "South-center vertical row — between Field 5 & Field 7 (near HQ)",
      map_pdf_url: "https://girlsacademyleague.com/wp-content/uploads/2026/11/GA-Winter-Surf-Park-TEAM-MAP.pdf"
    },
    "surf sports park|ga winter showcase|field 4": {
      lat: 32.97915, lng: -117.22915,
      address: "14989 Via De La Valle, Del Mar, CA 92014",
      notes: "SW corner along El Camino Real — south end of West row",
      map_pdf_url: "https://girlsacademyleague.com/wp-content/uploads/2026/11/GA-Winter-Surf-Park-TEAM-MAP.pdf"
    },
    "socal sports complex||complex": {
      lat: 33.24140, lng: -117.32660,
      address: "3302 Senior Center Dr, Oceanside, CA 92056",
      notes: "Main SoCal Sports Complex entrance off Senior Center Dr"
    },
    "kellogg-zaher soccer complex||complex": {
      lat: 36.17830, lng: -115.26660,
      address: "7901 W Washington Ave, Las Vegas, NV 89128",
      notes: "Kellogg-Zaher Soccer Complex main parking & fields"
    }
  };

  let remotePinCache = null;

  async function loadRemotePins() {
    if (remotePinCache) return remotePinCache;
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/venue_fields?select=venue_name,event_name,field_label,lat,lng,address,notes,map_pdf_url&limit=1000`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Accept-Profile": "recruiting"
          }
        }
      );
      if (!res.ok) return {};
      const rows = await res.json();
      const map = {};
      for (const r of rows) {
        const k = `${(r.venue_name || "").toLowerCase().trim()}|${(r.event_name || "").toLowerCase().trim()}|${(r.field_label || "").toLowerCase().trim()}`;
        map[k] = r;
      }
      remotePinCache = map;
      return map;
    } catch {
      return {};
    }
  }

  async function resolvePin(venue, eventName, fieldLabel, fallbackAddress) {
    const v = (venue || "").toLowerCase().trim();
    const ev = (eventName || "").toLowerCase().trim();
    const f = (fieldLabel || "").toLowerCase().trim();

    const remote = await loadRemotePins();
    const lookupKeys = [
      `${v}|${ev}|${f}`,
      `${v}||${f}`,
      `${v}|${ev}|complex`,
      `${v}||complex`
    ];
    for (const k of lookupKeys) {
      if (remote[k]) return { ...remote[k], exact: k.endsWith(`|${f}`) && f !== "complex" };
    }
    for (const k of lookupKeys) {
      if (LOCAL_FIELD_PINS[k]) return { ...LOCAL_FIELD_PINS[k], exact: k.endsWith(`|${f}`) && f !== "complex" };
    }
    return {
      lat: null,
      lng: null,
      address: fallbackAddress || venue,
      notes: "Complex address pin (exact field number not yet mapped)",
      exact: false
    };
  }

  function injectStyles() {
    if (document.getElementById("field-locator-styles")) return;
    const style = document.createElement("style");
    style.id = "field-locator-styles";
    style.textContent = `
      .field-pin-link {
        color: #72bcec;
        text-decoration: none;
        border-bottom: 1px dashed rgba(252, 108, 47, 0.75);
        cursor: pointer;
        transition: color 0.18s ease, border-color 0.18s ease;
        display: inline-flex;
        align-items: center;
        gap: 3px;
      }
      .field-pin-link:hover {
        color: #fc6c2f;
        border-bottom-color: #fc6c2f;
      }
      .fl-overlay {
        position: fixed;
        inset: 0;
        background: rgba(11, 13, 28, 0.82);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        z-index: 10050;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
      }
      .fl-overlay.open { display: flex; }
      .fl-modal {
        width: 100%;
        max-width: 520px;
        background: #1b1c31;
        border: 2.5px solid #fc6c2f;
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
        color: #ffffff;
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        animation: flPopIn 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      @keyframes flPopIn {
        from { opacity: 0; transform: scale(0.94) translateY(8px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .fl-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 16px 18px 12px;
        background: linear-gradient(135deg, #141628 0%, #202342 100%);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      .fl-title {
        font-family: 'Orbitron', sans-serif;
        font-size: 16px;
        font-weight: 800;
        color: #ffffff;
        margin: 0 0 4px 0;
        display: flex;
        align-items: center;
        gap: 7px;
      }
      .fl-badge {
        font-size: 9.5px;
        font-weight: 700;
        background: rgba(252, 108, 47, 0.18);
        color: #fc6c2f;
        border: 1px solid #fc6c2f;
        padding: 2px 7px;
        border-radius: 10px;
        letter-spacing: 0.4px;
        white-space: nowrap;
        flex: 0 0 auto;
      }
      .fl-sub {
        font-size: 12.5px;
        color: #72bcec;
        margin: 0;
        line-height: 1.35;
      }
      .fl-close {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #ffffff;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        font-size: 20px;
        line-height: 1;
        cursor: pointer;
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .fl-close:hover { background: #fc6c2f; border-color: #fc6c2f; }
      .fl-map-wrap {
        position: relative;
        width: 100%;
        height: 250px;
        background: #0f1120;
      }
      .fl-map-wrap iframe {
        width: 100%;
        height: 100%;
        border: 0;
        display: block;
      }
      .fl-body {
        padding: 14px 18px 18px;
      }
      .fl-note {
        font-size: 12.5px;
        color: #cbd5e1;
        background: rgba(255, 255, 255, 0.05);
        border-left: 3px solid #fc6c2f;
        padding: 8px 10px;
        border-radius: 6px;
        margin: 0 0 14px 0;
        line-height: 1.4;
      }
      .fl-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      .fl-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 11px 12px;
        border-radius: 12px;
        font-family: 'Orbitron', sans-serif;
        font-size: 11.5px;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        border: 2px solid transparent;
        transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
        text-align: center;
      }
      .fl-btn:hover { transform: translateY(-1.5px); }
      .fl-btn-walk {
        background: #fc6c2f;
        color: #ffffff;
        box-shadow: 0 6px 16px rgba(252, 108, 47, 0.35);
      }
      .fl-btn-drive {
        background: #272947;
        color: #ffffff;
        border-color: #72bcec;
      }
      .fl-btn-secondary {
        background: rgba(255, 255, 255, 0.07);
        color: #e2e8f0;
        border-color: rgba(255, 255, 255, 0.16);
        font-family: 'Plus Jakarta Sans', sans-serif;
        font-size: 12px;
        padding: 8px 10px;
      }
      .fl-footer-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
        justify-content: space-between;
        align-items: center;
      }
      .fl-gps-text {
        font-size: 11px;
        color: #94a3b8;
        font-family: monospace;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    let ov = document.getElementById("field-locator-overlay");
    if (ov) return ov;
    ov = document.createElement("div");
    ov.id = "field-locator-overlay";
    ov.className = "fl-overlay";
    ov.innerHTML = `
      <div class="fl-modal" role="dialog" aria-modal="true" aria-labelledby="fl-title">
        <div class="fl-header">
          <div>
            <h3 id="fl-title" class="fl-title"></h3>
            <p id="fl-sub" class="fl-sub"></p>
          </div>
          <button type="button" class="fl-close" id="fl-close-btn" aria-label="Close field map">&times;</button>
        </div>
        <div class="fl-map-wrap">
          <div id="fl-leaflet-map" style="width:100%;height:100%;"></div>
        </div>
        <div class="fl-body">
          <p id="fl-note" class="fl-note"></p>
          <div class="fl-actions">
            <a id="fl-walk-gmaps" class="fl-btn fl-btn-walk" target="_blank" rel="noopener noreferrer">🚶 Walk Here (Google)</a>
            <a id="fl-drive-gmaps" class="fl-btn fl-btn-drive" target="_blank" rel="noopener noreferrer">🚗 Drive Here</a>
          </div>
          <div class="fl-footer-row">
            <a id="fl-apple-walk" class="fl-btn fl-btn-secondary" target="_blank" rel="noopener noreferrer">🍎 Apple Maps (Walk)</a>
            <a id="fl-pdf-map" class="fl-btn fl-btn-secondary" target="_blank" rel="noopener noreferrer" style="display:none;">🗺️ Official Field Map</a>
            <button type="button" id="fl-copy-gps" class="fl-btn fl-btn-secondary">📋 Copy GPS</button>
          </div>
          <div style="margin-top:8px; text-align:center;">
            <span id="fl-gps-coords" class="fl-gps-text"></span>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => {
      if (e.target === ov) ov.classList.remove("open");
    });
    document.getElementById("fl-close-btn").addEventListener("click", () => {
      ov.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") ov.classList.remove("open");
    });
    return ov;
  }

  let leafletReadyPromise = null;
  let leafletMap = null;
  let leafletMarker = null;

  function ensureLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletReadyPromise) return leafletReadyPromise;
    leafletReadyPromise = new Promise((resolve, reject) => {
      if (!document.getElementById("fl-leaflet-css")) {
        const link = document.createElement("link");
        link.id = "fl-leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = () => resolve(window.L);
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return leafletReadyPromise;
  }

  async function renderSatelliteMap(lat, lng, label, exact) {
    const container = document.getElementById("fl-leaflet-map");
    if (lat == null || lng == null) {
      container.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#94a3b8;font-size:13px;padding:16px;text-align:center;">Tap Walking or Driving Directions below to open this venue in Maps.</div>`;
      return;
    }
    try {
      const L = await ensureLeaflet();
      if (!leafletMap) {
        leafletMap = L.map("fl-leaflet-map", { zoomControl: true, attributionControl: false }).setView([lat, lng], exact ? 17 : 16);
        L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
          maxZoom: 19
        }).addTo(leafletMap);
      } else {
        leafletMap.setView([lat, lng], exact ? 17 : 16);
      }
      if (leafletMarker) leafletMap.removeLayer(leafletMarker);
      const pinIcon = L.divIcon({
        className: "",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20],
        html: `<div style="width:36px;height:36px;border-radius:50%;background:rgba(252,108,47,0.92);border:3px solid #ffffff;box-shadow:0 0 18px rgba(252,108,47,0.9),0 4px 12px rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;color:#fff;font-family:Orbitron,sans-serif;font-size:11px;font-weight:800;">#17</div>`
      });
      leafletMarker = L.marker([lat, lng], { icon: pinIcon }).addTo(leafletMap).bindPopup(`<strong>${label}</strong>`).openPopup();
      setTimeout(() => leafletMap.invalidateSize(), 120);
    } catch {
      container.innerHTML = `<iframe src="https://maps.google.com/maps?q=${lat},${lng}&t=k&z=18&ie=UTF8&iwloc=&output=embed" style="width:100%;height:100%;border:0;" loading="lazy"></iframe>`;
    }
  }

  async function openFieldLocator(opts) {
    injectStyles();
    const ov = ensureModal();
    const pin = await resolvePin(opts.venue, opts.event, opts.field, opts.address);

    const hasCoords = pin.lat != null && pin.lng != null;
    const destParam = hasCoords ? `${pin.lat},${pin.lng}` : encodeURIComponent(pin.address || opts.venue);

    document.getElementById("fl-title").innerHTML =
      `<span>${opts.field !== "Complex" ? opts.field + " — " : ""}${opts.venue}</span>` +
      (pin.exact ? ` <span class="fl-badge">EXACT PIN</span>` : "");
    document.getElementById("fl-sub").textContent = opts.matchInfo || pin.address || "";
    document.getElementById("fl-note").textContent =
      (pin.notes ? pin.notes + " · " : "") + (pin.address || opts.address || "");

    ov.classList.add("open");
    renderSatelliteMap(pin.lat, pin.lng, `${opts.field !== "Complex" ? opts.field + " · " : ""}${opts.venue}`, pin.exact);

    document.getElementById("fl-walk-gmaps").href =
      `https://www.google.com/maps/dir/?api=1&destination=${destParam}&travelmode=walking`;
    document.getElementById("fl-drive-gmaps").href =
      `https://www.google.com/maps/dir/?api=1&destination=${destParam}&travelmode=driving`;
    document.getElementById("fl-apple-walk").href =
      hasCoords
        ? `https://maps.apple.com/?daddr=${pin.lat},${pin.lng}&dirflg=w`
        : `https://maps.apple.com/?daddr=${encodeURIComponent(pin.address || opts.venue)}&dirflg=w`;

    const pdfBtn = document.getElementById("fl-pdf-map");
    if (pin.map_pdf_url) {
      pdfBtn.href = pin.map_pdf_url;
      pdfBtn.style.display = "inline-flex";
    } else {
      pdfBtn.style.display = "none";
    }

    const gpsText = hasCoords ? `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : (pin.address || "");
    document.getElementById("fl-gps-coords").textContent = hasCoords ? `Pinned GPS: ${gpsText}` : gpsText;

    const copyBtn = document.getElementById("fl-copy-gps");
    copyBtn.textContent = "📋 Copy GPS";
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(gpsText);
      } catch {
        const tmp = document.createElement("input");
        tmp.value = gpsText;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        document.body.removeChild(tmp);
      }
      copyBtn.textContent = "✓ Copied!";
      setTimeout(() => (copyBtn.textContent = "📋 Copy GPS"), 1800);
    };

    if (typeof window.trackButtonEvent === "function") {
      window.trackButtonEvent(`Field Map: ${opts.venue} ${opts.field}`);
    }
  }

  window.openFieldLocator = openFieldLocator;

  // Auto-bind all .field-pin-link elements on DOM ready
  document.addEventListener("DOMContentLoaded", () => {
    injectStyles();
    document.addEventListener("click", (e) => {
      const link = e.target.closest(".field-pin-link");
      if (!link) return;
      e.preventDefault();
      openFieldLocator({
        venue: link.dataset.venue || "",
        event: link.dataset.event || "",
        field: link.dataset.field || "Complex",
        address: link.dataset.address || "",
        matchInfo: link.dataset.match || ""
      });
    });
  });
})();
