/**
 * analytics.js — Reusable Multi-Tenant Recruiting Portal Attribution & Telemetry
 * UpSkillU Recruiting SaaS
 *
 * Captures UTM + per-school (tid) attribution from recruiting emails, QR codes,
 * social links, and direct visits. Logs first-party sessions, active engaged time,
 * and coach interaction events via write-only Supabase RPCs (recruiting schema)
 * AND mirrors structured parameters into GA4 (window.gtag) when present.
 */
(function () {
  "use strict";

  var PLAYER_SLUG = window.PLAYER_SLUG || "ava-delaurie";
  var SUPABASE_URL = window.SUPABASE_URL || "https://osrsuvmwbnlvdiearfce.supabase.co";
  var SUPABASE_ANON_KEY =
    window.SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zcnN1dm13Ym5sdmRpZWFyZmNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxODIxOTUsImV4cCI6MjA5MTc1ODE5NX0.Wvn-HYb4d4xEcE1h2hNcyP-GyNlYVj3Nu2DUHguxBrQ";

  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var STORAGE_KEY = "upskillu_attr_" + PLAYER_SLUG;

  function genToken() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "sess-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function detectDevice() {
    var w = window.innerWidth || 0;
    if (w > 0 && w < 768) return "mobile";
    if (w >= 768 && w <= 1024) return "tablet";
    if (w > 1024) return "desktop";
    return "unknown";
  }

  function loadAttribution() {
    var saved = {};
    try {
      saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || "{}");
    } catch (e) {
      saved = {};
    }

    var params = new URLSearchParams(window.location.search);
    var rawTid = (params.get("tid") || "").trim();
    var validTid = UUID_RE.test(rawTid) ? rawTid : saved.tid || null;

    var attr = {
      session_token: saved.session_token || genToken(),
      tid: validTid,
      utm_source: (params.get("utm_source") || saved.utm_source || (validTid ? "email" : "direct")).slice(0, 80),
      utm_medium: (params.get("utm_medium") || saved.utm_medium || (validTid ? "recruiting" : "")).slice(0, 80) || null,
      utm_campaign: (params.get("utm_campaign") || saved.utm_campaign || "").slice(0, 120) || null,
      utm_content: (params.get("utm_content") || saved.utm_content || "").slice(0, 120) || null,
    };

    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attr));
    } catch (e) {
      // Ignore private-mode storage restrictions
    }
    return attr;
  }

  function callRpc(fnName, payload, keepalive) {
    try {
      return fetch(SUPABASE_URL + "/rest/v1/rpc/" + fnName, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: "Bearer " + SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
          "Content-Profile": "recruiting",
          "Accept-Profile": "recruiting",
        },
        body: JSON.stringify(payload),
        keepalive: Boolean(keepalive),
      }).catch(function () {});
    } catch (e) {
      return Promise.resolve();
    }
  }

  var attr = loadAttribution();
  var engagedSeconds = 0;

  function logEvent(eventName, label, targetUrl, extraMeta) {
    if (!eventName) return;
    if (typeof window.gtag === "function") {
      try {
        window.gtag("event", eventName, {
          player_slug: PLAYER_SLUG,
          event_label: (label || "").slice(0, 120),
          link_url: targetUrl || undefined,
          utm_campaign: attr.utm_campaign || undefined,
          utm_source: attr.utm_source || undefined,
          target_id: attr.tid || undefined,
        });
      } catch (e) {}
    }

    callRpc(
      "log_portal_event",
      {
        p_player_slug: PLAYER_SLUG,
        p_session_token: attr.session_token,
        p_event_name: eventName,
        p_event_label: label ? String(label).slice(0, 200) : null,
        p_target_url: targetUrl ? String(targetUrl).slice(0, 500) : null,
        p_target_id: attr.tid,
        p_utm_source: attr.utm_source,
        p_utm_campaign: attr.utm_campaign,
        p_metadata: extraMeta || {},
      },
      true
    );
  }

  // Expose unified tracker for inline handlers (e.g., video swaps, share button)
  window.UpSkillUAnalytics = {
    track: logEvent,
    getAttribution: function () {
      return Object.assign({}, attr);
    },
  };
  window.trackButtonEvent = function (buttonName) {
    logEvent(buttonName, buttonName, window.location.href);
  };

  // 1. Log initial session on load
  callRpc("log_portal_session", {
    p_player_slug: PLAYER_SLUG,
    p_session_token: attr.session_token,
    p_target_id: attr.tid,
    p_utm_source: attr.utm_source,
    p_utm_medium: attr.utm_medium,
    p_utm_campaign: attr.utm_campaign,
    p_utm_content: attr.utm_content,
    p_page_path: window.location.pathname || "/",
    p_referrer: document.referrer || null,
    p_device_type: detectDevice(),
    p_user_agent: navigator.userAgent || null,
  });

  // 2. Engaged-time heartbeat (every 10s while tab is visible + final pagehide flush)
  var heartbeatTimer = window.setInterval(function () {
    if (document.visibilityState === "visible") {
      engagedSeconds += 10;
      callRpc("log_portal_heartbeat", {
        p_player_slug: PLAYER_SLUG,
        p_session_token: attr.session_token,
        p_duration_seconds: engagedSeconds,
      });
    }
  }, 10000);

  window.addEventListener("pagehide", function () {
    window.clearInterval(heartbeatTimer);
    if (engagedSeconds > 0) {
      callRpc(
        "log_portal_heartbeat",
        {
          p_player_slug: PLAYER_SLUG,
          p_session_token: attr.session_token,
          p_duration_seconds: engagedSeconds,
        },
        true
      );
    }
  });

  // 3. Unified click instrumentation across all portal modules
  document.addEventListener(
    "click",
    function (e) {
      var el = e.target && e.target.closest ? e.target.closest("button, a, .carousel-thumb, .schedule-header") : null;
      if (!el) return;
      var id = el.id || "";
      var cls = typeof el.className === "string" ? el.className : "";
      var href = el.getAttribute("href") || "";
      var label = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);

      if (id.indexOf("kick-ava") !== -1 || cls.indexOf("kick-widget") !== -1) {
        logEvent("kick_with_ava_click", label, href);
      } else if (cls.indexOf("field-pin") !== -1 || cls.indexOf("fl-btn") !== -1) {
        logEvent("field_gps_pin_click", label, href);
      } else if (
        cls.indexOf("ma-ics") !== -1 ||
        cls.indexOf("ma-gcal") !== -1 ||
        cls.indexOf("ma-cal") !== -1 ||
        cls.indexOf("ma-remind") !== -1
      ) {
        logEvent("calendar_alert_click", label, href);
      } else if (cls.indexOf("ma-live") !== -1 || id.indexOf("ma-live") !== -1) {
        logEvent("live_alerts_click", label, href);
      } else if (href.indexOf("veo.co") !== -1) {
        logEvent("veo_click", label || href, href);
      } else if (href.indexOf("youtube.com") !== -1 || href.indexOf("youtu.be") !== -1 || cls.indexOf("carousel-thumb") !== -1) {
        logEvent("video_play", label || href, href);
      } else if (href.indexOf("ncsasports.org") !== -1) {
        logEvent("ncsa_click", label || "NCSA Profile", href);
      } else if (href.indexOf("instagram.com") !== -1) {
        logEvent("instagram_click", label || "Instagram", href);
      } else if (cls.indexOf("share-btn") !== -1) {
        logEvent("share_click", label || "Share Portal", window.location.href);
      } else if (cls.indexOf("schedule-header") !== -1) {
        logEvent("schedule_toggle", label || "Upcoming Schedule", null);
      }
    },
    true
  );
})();
