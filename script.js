/* =========================================================
   LEVELZ DANCES — script.js
   Plain (non-module) script so it runs from file:// too.
   API key is NOT in this file. It lives in the serverless
   function at netlify/functions/youtube.js (env var).
   ========================================================= */
(function () {
  "use strict";

  /* ---------- CONFIG ---------- */
  const CONFIG = {
    YT_CHANNEL_URL: "https://www.youtube.com/@levelsdances",
    TIKTOK_URL: "https://www.tiktok.com/@levelsdances?_r=1&_t=ZS-9BjpPcinbLp",
    ADSENSE_CLIENT: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6235531076395801",
    AD_SLOT: "",
    POLL_SECONDS: 300,
    demo: true, // flipped to false automatically once /api/videos responds
  };

  /* ---------- shortcuts ---------- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* ---------- elements ---------- */
  const elCards = $("#cards");
  const elLatest = $("#latest");
  const elLatestThumb = $("#latestThumb");
  const elLatestTitle = $("#latestTitle");
  const elLatestDate = $("#latestDate");
  const elLive = $("#live");
  const elLiveTxt = $("#liveTxt");
  const elDemoNote = $("#demoNote");
  const elToast = $("#toast");
  const elConsent = $("#consent");
  const elMenu = $("#menu");
  const elLinks = $("#links");
  const elYr = $("#yr");
  const elPdate = $("#pdate");
  const elCform = $("#cform");
  const elCmsg = $("#cmsg");

  /* ---------- boot: wire up static links ---------- */
  if ($("#ttHero")) $("#ttHero").href = CONFIG.TIKTOK_URL;
  if ($("#ttBand")) $("#ttBand").href = CONFIG.TIKTOK_URL;
  if ($("#ytAll")) $("#ytAll").href = CONFIG.YT_CHANNEL_URL;
  if (elYr) elYr.textContent = new Date().getFullYear();
  if (elPdate)
    elPdate.textContent = new Date().toLocaleDateString("en", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  /* ---------- mobile menu ---------- */
  if (elMenu && elLinks) {
    elMenu.addEventListener("click", () => elLinks.classList.toggle("open"));
    elLinks.addEventListener("click", () => elLinks.classList.remove("open"));
  }

  /* ---------- state ---------- */
  let videos = [];
  const known = new Set();
  let firstLoad = true;
  let unseen = 0;
  const baseTitle = document.title;

  /* ---------- helpers ---------- */
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));

  function ago(d) {
    const s = (Date.now() - new Date(d)) / 1000;
    const u = [
      [31536000, "year"],
      [2592000, "month"],
      [604800, "week"],
      [86400, "day"],
      [3600, "hour"],
      [60, "minute"],
    ];
    for (const [n, l] of u) {
      if (s >= n) {
        const v = Math.floor(s / n);
        return v + " " + l + (v > 1 ? "s" : "") + " ago";
      }
    }
    return "just now";
  }

  function toast(msg, href) {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.classList.add("show");
    elToast.onclick = () => {
      if (href) window.open(href, "_blank", "noopener");
      elToast.classList.remove("show");
    };
    setTimeout(() => elToast.classList.remove("show"), 9000);
  }

  function setLive(ok, txt) {
    if (!elLive || !elLiveTxt) return;
    elLive.classList.toggle("off", !ok);
    elLiveTxt.textContent = txt;
  }

  /* ---------- render ---------- */
  function cardHTML(v, fresh) {
    return `<a class="card ${fresh ? "fresh" : ""}" href="${v.url}" target="_blank" rel="noopener">
      <div class="t" style="background-image:url('${v.thumb}')">
        ${fresh ? '<span class="badge">New</span>' : ""}
        <div class="play"><i></i></div>
      </div>
      <div class="body"><h3>${esc(v.title)}</h3><small>${ago(v.date)}</small></div>
    </a>`;
  }

  function render(freshIds = []) {
    if (elCards)
      elCards.innerHTML = videos
        .map((v) => cardHTML(v, freshIds.includes(v.id)))
        .join("");
    const l = videos[0];
    if (l) {
      if (elLatest) elLatest.href = l.url;
      if (elLatestThumb) elLatestThumb.style.backgroundImage = `url('${l.thumb}')`;
      if (elLatestTitle) elLatestTitle.textContent = l.title;
      if (elLatestDate) elLatestDate.textContent = "Newest upload · " + ago(l.date);
    }
  }

  /* ---------- data ---------- */
  async function fetchVideos() {
    try {
      const r = await fetch("/api/videos", { cache: "no-store" });
      if (!r.ok) throw new Error("API " + r.status);
      const j = await r.json();
      if (!j.videos || !j.videos.length) throw new Error("Empty response");
      CONFIG.demo = false;
      return j.videos;
    } catch {
      // No backend available (e.g. opened from file://) — fall back to demo
      return demoData();
    }
  }

  function demoData() {
    const t = [
      "Full routine: Level 5 challenge",
      "Slow-motion breakdown of the new step",
      "Dancing with fans in the studio",
      "Beginner tutorial: your first 3 moves",
      "Behind the scenes: shoot day",
      "Group choreography reveal",
    ];
    const g = ["#8a6bff", "#ff7a1a", "#2fd1b4", "#ff5d9e", "#5aa0ff", "#f5c84a"];
    return t.map((x, i) => ({
      id: "demo" + i,
      title: x,
      date: new Date(Date.now() - i * 864e5 * 3).toISOString(),
      thumb:
        "data:image/svg+xml;utf8," +
        encodeURIComponent(
          `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360'><rect width='640' height='360' fill='${g[i]}'/><text x='32' y='200' font-size='54' font-family='sans-serif' font-weight='800' fill='#140d24'>LEVELZ</text></svg>`
        ),
      url: CONFIG.YT_CHANNEL_URL,
    }));
  }

  /* ---------- polling ---------- */
  async function check() {
    try {
      const list = await fetchVideos();
      const fresh = list.filter((v) => !known.has(v.id));

      if (firstLoad) {
        videos = list;
        list.forEach((v) => known.add(v.id));
        firstLoad = false;
        render();
        if (CONFIG.demo && elDemoNote) elDemoNote.hidden = false;
      } else if (fresh.length) {
        fresh.forEach((v) => known.add(v.id));
        videos = list;
        render(fresh.map((v) => v.id));
        toast("New video: " + fresh[0].title, fresh[0].url);
        unseen += fresh.length;
        document.title = `(${unseen}) New video | Levelz Dances`;
      } else {
        videos = list;
        render();
      }

      setLive(
        true,
        CONFIG.demo
          ? "Demo mode · checking every " + CONFIG.POLL_SECONDS + "s"
          : "Live · updated " +
              new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
      );
    } catch (e) {
      console.error(e);
      setLive(false, "Can't reach YouTube. Retrying…");
      if (firstLoad && elCards) {
        elCards.innerHTML = `<div class="note">Videos could not load. Check your API key and channel ID, or <a href="${CONFIG.YT_CHANNEL_URL}" target="_blank" rel="noopener">watch on YouTube</a>.</div>`;
      }
    }
  }

  check();
  setInterval(() => {
    if (!document.hidden) check();
  }, CONFIG.POLL_SECONDS * 1000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      document.title = baseTitle;
      unseen = 0;
      check();
    }
  });

  /* Optional SSE hookup if you have a backend pushing new videos */
  try {
    if (window.EventSource) {
      new EventSource("/api/stream").addEventListener("new-video", () =>
        check()
      );
    }
  } catch {
    /* no backend — ignore */
  }

  /* Console helper for demo: type simulateUpload() to see the live alert */
  window.simulateUpload = function () {
    const v = {
      id: "new" + Date.now(),
      title: "Brand new drop: Levelz freestyle",
      date: new Date().toISOString(),
      thumb: demoData()[0].thumb,
      url: CONFIG.YT_CHANNEL_URL,
    };
    known.add(v.id);
    videos.unshift(v);
    render([v.id]);
    toast("New video: " + v.title, v.url);
  };

  /* ---------- page routing (about/contact/privacy/terms) ---------- */
  const pages = ["about", "contact", "privacy", "terms"];

  function route() {
    const path = location.pathname.split("/").pop() || "";
    const slug = path.replace(/\.html?$/i, "").replace(/^\/|\/$/g, "");
    const sub = pages.includes(slug);

    document.body.classList.toggle("sub", sub);
    $$(".page").forEach((p) => p.classList.toggle("on", p.id === slug));

    if (sub) scrollTo(0, 0);
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || a.target || a.origin !== location.origin) return;
    const path = a.pathname.split("/").pop() || "";
    const slug = path.replace(/\.html?$/i, "").replace(/^\/|\/$/g, "");
    const isHome = slug === "" || slug === "index";
    if (!isHome && !pages.includes(slug)) return;
    e.preventDefault();
    history.pushState(null, "", a.pathname + a.hash);
    route();
    if (a.hash) document.querySelector(a.hash)?.scrollIntoView();
  });

  addEventListener("popstate", route);
  route();

  /* ---------- contact form ---------- */
  if (elCform) {
    elCform.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (elCmsg) elCmsg.textContent = "Sending…";
      try {
        const r = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(elCform))),
        });
        const j = await r.json();
        if (elCmsg) elCmsg.textContent = j.message || "Sent.";
        if (r.ok) elCform.reset();
      } catch {
        if (elCmsg)
          elCmsg.textContent = "Could not send. Please try again later.";
      }
    });
  }

  /* ---------- AdSense with consent ---------- */
  function loadAds(personalised) {
    if (!CONFIG.ADSENSE_CLIENT || CONFIG.ADSENSE_CLIENT.includes("XXXX")) {
      $$("[data-ad]").forEach(
        (a) =>
          (a.innerHTML =
            '<div class="ph">Ad space (add your AdSense ID in CONFIG)</div>')
      );
      return;
    }

    window.adsbygoogle = window.adsbygoogle || [];
    if (!personalised) window.adsbygoogle.requestNonPersonalizedAds = 1;

    const s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src =
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
      CONFIG.ADSENSE_CLIENT;
    document.head.appendChild(s);

    $$("[data-ad]").forEach((a) => {
      a.innerHTML = `<ins class="adsbygoogle" style="display:block"
        data-ad-client="${CONFIG.ADSENSE_CLIENT}"
        data-ad-slot="${CONFIG.AD_SLOT}"
        data-ad-format="auto"
        data-full-width-responsive="true"></ins>`;
      window.adsbygoogle.push({});
    });
  }

  const pref = localStorage.getItem("lz-consent");
  if (pref) {
    loadAds(pref === "yes");
  } else if (elConsent) {
    elConsent.style.display = "block";
  }

  function choose(v) {
    localStorage.setItem("lz-consent", v);
    if (elConsent) elConsent.style.display = "none";
    loadAds(v === "yes");
  }

  if ($("#accept")) $("#accept").addEventListener("click", () => choose("yes"));
  if ($("#decline")) $("#decline").addEventListener("click", () => choose("no"));
})();