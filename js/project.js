(() => {
    "use strict";

    const DATA_URL = "json/projects.json";
    const DATA_FALLBACK = "js/projects.js"; // same data as a script, used when the page is opened by double-click

    const $ = (id) => document.getElementById(id);
    const el = (tag, props = {}, ...kids) => {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(props)) {
            if (k === "ariaLabel") n.setAttribute("aria-label", v); else n[k] = v;
        }
        kids.forEach((k) => n.append(k));
        return n;
    };
    $("year").textContent = "© " + new Date().getFullYear();

    const slugOf = (p) => p.slug || String(p.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const safeUrl = (u) => typeof u === "string" && /^https?:\/\//i.test(u.trim()) ? u.trim() : null;
    const safeImg = (u) => typeof u === "string" && u.trim() && !/^\s*(javascript|data|vbscript):/i.test(u) ? u.trim() : null;

    const KNOWN = {
        JavaScript: "#b08900", TypeScript: "#2b6cb0", Python: "#2f6f9f", Java: "#b3541e", Go: "#00859b",
        Rust: "#a4472b", "C++": "#a0306a", C: "#555e6e", "C#": "#2f7d32", HTML: "#c4451c", CSS: "#6b46c1",
        Assembly: "#6d5a3a", SQL: "#3b6ea5"
    };
    const langColor = (l) => {
        if (KNOWN[l]) return KNOWN[l];
        let h = 0; for (const c of l) h = (h * 31 + c.charCodeAt(0)) % 360;
        return `hsl(${h} 45% 38%)`;
    };
    const STATUS = { wip: "In progress", private: "Private" };

    // ---- Data loading (same logic as the home page) ----
    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = src; s.onload = resolve; s.onerror = () => reject(new Error("missing"));
            document.head.append(s);
        });
    }
    async function readProjects() {
        if (location.protocol !== "file:") {
            let r;
            try { r = await fetch(DATA_URL, { cache: "no-cache" }); }
            catch (e) { throw new Error("Could not request " + DATA_URL + " (" + e.message + ")."); }
            if (r.ok) {
                try { return await r.json(); }
                catch (e) { throw new Error(DATA_URL + " was found but its JSON is invalid: " + e.message); }
            }
            try { await loadScript(DATA_FALLBACK); } catch (e) { /* handled below */ }
            if (window.PROJECTS) return window.PROJECTS;
            throw new Error("HTTP " + r.status + " for " + r.url + ".");
        }
        await loadScript(DATA_FALLBACK);
        if (window.PROJECTS) return window.PROJECTS;
        throw new Error("js/projects.js not found.");
    }

    // ---- Lightbox ----
    const lb = $("lightbox");
    function openLightbox(src, alt) {
        $("lbImg").src = src; $("lbImg").alt = alt || "";
        lb.showModal();
    }
    $("lbClose").addEventListener("click", () => lb.close());
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });

    // ---- Rendering ----
    function render(list, idx) {
        const p = list[idx];
        const root = $("project");
        root.replaceChildren();
        document.title = p.name + " — Etan Grimault";
        document.querySelector('meta[name="description"]').content = p.description || p.name;

        root.append(el("a", { className: "back", href: "index.html#work", textContent: "Back to all projects" }));
        root.append(el("h1", { textContent: p.name }));

        const meta = el("p", { className: "pmeta" });
        if (STATUS[p.status]) meta.append(el("span", { className: "tag", textContent: STATUS[p.status] }));
        if (p.language) {
            const dot = el("span", { className: "dot" }); dot.style.background = langColor(p.language);
            meta.append(el("span", {}, dot, p.language));
        }
        root.append(meta);

        if (p.description) root.append(el("p", { className: "lead", textContent: p.description }));

        const full = p["full-desc"];
        if (typeof full === "string" && full.trim()) {
            const prose = el("div", { className: "prose" });
            full.split(/\n\s*\n/).forEach((para) => prose.append(el("p", { textContent: para.trim() })));
            root.append(prose);
        }

        if (Array.isArray(p.topics) && p.topics.length) {
            const ul = el("ul", { className: "tags", ariaLabel: "Topics" });
            p.topics.forEach((t) => ul.append(el("li", { textContent: t })));
            root.append(ul);
        }

        // Up to three images: "images": ["img/a.png", { "src": "img/b.png", "alt": "Menu screen" }]
        const imgs = (Array.isArray(p.images) ? p.images : []).slice(0, 3)
            .map((i) => typeof i === "string" ? { src: i } : i)
            .filter((i) => i && safeImg(i.src));
        if (imgs.length) {
            const g = el("div", { className: "gallery n" + imgs.length });
            imgs.forEach((i, n) => {
                const alt = i.alt || `${p.name}, screenshot ${n + 1}`;
                const img = el("img", { src: safeImg(i.src), alt, loading: "lazy" });
                const btn = el("button", { type: "button", ariaLabel: "Enlarge: " + alt }, img);
                btn.addEventListener("click", () => openLightbox(img.src, alt));
                img.addEventListener("error", () => btn.remove()); // missing file: hide it instead of showing a broken icon
                g.append(btn);
            });
            root.append(g);
        }

        const url = safeUrl(p.url);
        if (url) {
            root.append(el("div", { className: "pactions" },
                el("a", { className: "btn primary", href: url, target: "_blank", rel: "noopener", textContent: "View the code on GitHub" })));
        }

        if (list.length > 1) {
            const nav = el("nav", { className: "pnav", ariaLabel: "Other projects" });
            const mk = (q, label, cls) => el("a", { className: cls, href: "project.html?p=" + encodeURIComponent(slugOf(q)) },
                el("small", { textContent: label }), el("b", { textContent: q.name }));
            if (idx > 0) nav.append(mk(list[idx - 1], "Previous project", "prev"));
            if (idx < list.length - 1) nav.append(mk(list[idx + 1], "Next project", "next"));
            if (nav.children.length) root.append(nav);
        }
    }

    function showMessage(title, msg) {
        $("project").replaceChildren(
            el("a", { className: "back", href: "index.html#work", textContent: "Back to all projects" }),
            el("p", { className: "state" }, el("strong", { textContent: title + " " }), msg));
    }

    async function init() {
        try {
            const data = await readProjects();
            const list = (Array.isArray(data) ? data : data.projects || []).filter((p) => p && p.name);
            const wanted = new URLSearchParams(location.search).get("p");
            const idx = list.findIndex((p) => slugOf(p) === wanted);
            if (idx === -1) return showMessage("Project not found.", "The address may be wrong, or the project was renamed.");
            render(list, idx);
        } catch (e) {
            console.error(e);
            showMessage("Couldn't load the project.", e.message);
        }
    }
    init();
})();
