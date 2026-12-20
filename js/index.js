(() => {
  "use strict";

  // ---- Settings you can edit ----
  const DATA_URL = "json/projects.json";   // path is relative to index.html
  const DATA_FALLBACK = "js/projects.js"; // same data as a script, used when the page is opened by double-click
  // --------------------------------

  const $ = (id) => document.getElementById(id);
  const state = { repos: [], lang: null };
  const nf = new Intl.NumberFormat("en");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  $("year").textContent = "© " + new Date().getFullYear();

  // Stable color per language
  const KNOWN = {
    JavaScript: "#b08900", TypeScript: "#2b6cb0", Python: "#2f6f9f", Java: "#b3541e", Go: "#00859b",
    Rust: "#a4472b", "C++": "#a0306a", C: "#555e6e", "C#": "#2f7d32", HTML: "#c4451c", CSS: "#6b46c1",
    Shell: "#3f7f3f", Kotlin: "#7b4fd0", Swift: "#d1471f", PHP: "#5b6aa8", Ruby: "#a8222f", Vue: "#2f8a64",
    Dart: "#0f7ea8", Assembly: "#6d5a3a", SQL: "#3b6ea5", Lua: "#2c2c7a"
  };
  const langColor = (l) => {
    if (KNOWN[l]) return KNOWN[l];
    let h = 0; for (const c of l) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `hsl(${h} 45% 38%)`;
  };

  // Project page address: project.html?p=<slug>. The slug is "slug" in the JSON, or the name in lowercase with hyphens.
  const slugOf = (p) => p.slug || String(p.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    kids.forEach((k) => n.append(k));
    return n;
  };

  // ---- Loading the data ----
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error("missing"));
      document.head.append(s);
    });
  }

  async function readProjects() {
    // Servi en http(s) : lire le fichier JSON.
    if (location.protocol !== "file:") {
      let r;
      try {
        r = await fetch(DATA_URL, { cache: "no-cache" });
      } catch (e) {
        throw new Error("Requête impossible vers " + DATA_URL + " (" + e.message + ").");
      }
      if (r.ok) {
        try {
          return await r.json();
        } catch (e) {
          // Le fichier existe mais n'est pas du JSON valide (virgule en trop, guillemets, etc.)
          throw new Error(DATA_URL + " est trouvé mais le JSON est invalide : " + e.message);
        }
      }
      console.warn(DATA_URL + " : HTTP " + r.status + " (" + r.url + ")");
      // On tente quand même le fichier de secours ci-dessous.
      try { await loadScript(DATA_FALLBACK); } catch (e) { /* géré plus bas */ }
      if (window.PROJECTS) return window.PROJECTS;
      throw new Error("HTTP " + r.status + " sur " + r.url + ". Le fichier n'est pas à cet endroit : il doit être dans le même dossier que index.html, et le serveur doit être lancé depuis ce dossier.");
    }
    // Ouvert depuis le disque : fetch() est bloqué, mais un <script> classique charge.
    await loadScript(DATA_FALLBACK);
    if (window.PROJECTS) return window.PROJECTS;
    throw new Error("js/projects.js introuvable.");
  }

  async function load() {
    try {
      const data = await readProjects();
      const list = Array.isArray(data) ? data : data.projects;
      if (!Array.isArray(list)) throw new Error("format");
      // Accept "pushed" or "updated" for the last-activity date
      state.repos = list.filter((p) => p && p.name).map((p) => ({ ...p, pushed: p.pushed || p.updated, created: p.created || p.pushed || p.updated }));
      renderLangs();
      renderRepos();
    } catch (e) {
      renderError(e.message);
    }
  }

  // ---- Language bar ----
  function renderLangs() {
    const counts = {};
    state.repos.filter((r) => !r.fork && r.language).forEach((r) => counts[r.language] = (counts[r.language] || 0) + 1);
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (!entries.length) return;
    const bar = $("langbar");
    bar.replaceChildren();
    entries.forEach(([lang, n]) => {
      const b = el("button", { type: "button", textContent: `${lang} ${n}` });
      b.style.flexGrow = n; b.style.flexBasis = "0"; b.style.background = langColor(lang);
      b.title = `${lang}: ${n} repositor${n === 1 ? "y" : "ies"}`;
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        state.lang = state.lang === lang ? null : lang;
        bar.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b && state.lang !== null)));
        $("langhint").textContent = state.lang ? `Showing ${state.lang} only. Select it again to clear.` : "";
        renderRepos();
        if (state.lang) $("work").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      });
      bar.append(b);
    });
    $("langs").hidden = false;
  }

  // ---- Repository list ----
  function renderRepos() {
    const q = $("q").value.trim().toLowerCase();
    // Sort menu and fork checkbox are optional: without them, the JSON order is kept and every entry is shown.
    const sort = $("sort") ? $("sort").value : "json";
    const forks = $("forks") ? $("forks").checked : true;

    const list = state.repos.filter((r) =>
      (forks || !r.fork) &&
      (!state.lang || r.language === state.lang) &&
      (!q || (r.name + " " + (r.description || "") + " " + (r.topics || []).join(" ")).toLowerCase().includes(q))
    );

    const time = (d) => Date.parse(d) || 0;
    const cmp = {
      json: () => 0,
      pushed: (a, b) => time(b.pushed) - time(a.pushed),
      stars: (a, b) => (b.stars || 0) - (a.stars || 0),
      created: (a, b) => time(b.created) - time(a.created),
      name: (a, b) => a.name.localeCompare(b.name)
    }[sort];
    // Entries with "featured": true always come first
    list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || cmp(a, b));

    const ul = $("repos");
    ul.setAttribute("aria-busy", "false");
    ul.replaceChildren();
    $("count").textContent = `${list.length} ${list.length === 1 ? "repository" : "repositories"}`;

    if (!list.length) {
      ul.append(el("li", { className: "state" }, el("strong", { textContent: "No repositories match. " }), "Clear the search, pick another language, or include forks."));
      return;
    }

    const rel = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    const ago = (d) => {
      const days = Math.round((time(d) - Date.now()) / 864e5);
      if (Math.abs(days) < 31) return rel.format(days, "day");
      if (Math.abs(days) < 365) return rel.format(Math.round(days / 30), "month");
      return rel.format(Math.round(days / 365), "year");
    };

    list.forEach((r) => {
      const name = el("span", { className: "name", textContent: r.name });
      if (r.featured) name.append(el("small", { textContent: "featured" }));
      if (r.fork) name.append(el("small", { textContent: "fork" }));
      if (r.archived) name.append(el("small", { textContent: "archived" }));
      if (r.status === "wip") name.append(el("small", { textContent: "in progress" }));
      if (r.status === "private") name.append(el("small", { textContent: "private" }));

      const meta = el("span", { className: "meta" });
      if (r.language) {
        const d = el("span", { className: "dot" }); d.style.background = langColor(r.language);
        meta.append(el("span", {}, d, r.language));
      }
      if (r.stars) meta.append(el("span", { className: "stars", textContent: "★ " + nf.format(r.stars) }));
      if (time(r.pushed)) meta.append(el("span", { textContent: "Updated " + ago(r.pushed) }));

      const desc = el("p", { className: "desc", textContent: r.description || "No description yet." });
      const href = "project.html?p=" + encodeURIComponent(slugOf(r));

      const li = el("li", { className: "repo" });
      li.append(el("a", { className: "row", href }, name, desc, meta));
      ul.append(li);
    });
  }

  function renderError(detail) {
    console.error("Chargement des projets :", detail);
    const ul = $("repos");
    ul.setAttribute("aria-busy", "false");
    const msg = detail === "format"
      ? 'projects.json doit être une liste de projets, ou un objet avec une clé "projects".'
      : detail;
    ul.replaceChildren(el("li", { className: "state" }, el("strong", { textContent: "Impossible de charger les projets. " }), msg));
    $("count").textContent = "";
  }

  ["q", "sort", "forks"].forEach((id) => { const n = $(id); if (n) n.addEventListener("input", renderRepos); });
  load();
})();
