/* Shared UI: storage, cards, infinite feed, header search, toasts */
(function () {
    "use strict";

    // ---------------------------------------------------------------- helpers
    // Page addresses (this is a static site, so pages are files and the movie is in the address)
    const movieUrl = (ref, ep) => "movie.html?ref=" + encodeURIComponent(ref) + (ep ? "&ep=" + ep : "");
    const browseUrl = (qs) => "browse.html" + (qs ? "?" + qs : "");
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 250); }; };
    const $ = (sel, root) => (root || document).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : "Movie");
    const fmtTime = (s) => {
        s = Math.max(0, Math.floor(s || 0));
        const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
    };
    const PLACEHOLDER = "data:image/svg+xml;utf8," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#1d1f2b"/><path d="M6.6 3.2v2.6L9 4.5z" fill="#3a3d4c"/></svg>');

    // ---------------------------------------------------------------- storage (this browser only)
    const PREFIX = "crt:";
    const read = (k, d) => { try { const v = localStorage.getItem(PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
    const write = (k, v) => { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
    const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));

    function listStore(key, event) {
        return {
            all: () => read(key, []),
            has: (ref) => read(key, []).includes(ref),
            toggle(ref) {
                let list = read(key, []);
                const on = !list.includes(ref);
                list = on ? [ref].concat(list) : list.filter((r) => r !== ref);
                write(key, list);
                emit(event, { ref, on });
                return on;
            },
            clear() { write(key, []); emit(event, { ref: null, on: false }); },
        };
    }

    const Store = {
        watchlist: listStore("watchlist", "watchlist:change"),
        likes: listStore("likes", "likes:change"),
        progress: {
            all: () => read("progress", {}),
            get: (ref) => read("progress", {})[ref],
            set(ref, v) { const p = read("progress", {}); p[ref] = Object.assign({}, v, { at: Date.now() }); write("progress", p); },
            remove(ref) { const p = read("progress", {}); delete p[ref]; write("progress", p); },
        },
        pref: { get: (k, d) => read("pref:" + k, d), set: (k, v) => write("pref:" + k, v) },
    };

    // ---------------------------------------------------------------- cards
    const ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>';
    const ICON_WL = '<svg class="ic-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg><svg class="ic-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

    function meta(m) {
        const parts = [];
        if (m.year) parts.push(m.year);
        parts.push(cap(m.type));
        if (m.tags && m.tags[0]) parts.push(m.tags[0].tagValue);
        return parts.map(esc).join(" · ");
    }

    function card(m, i) {
        const on = Store.watchlist.has(m.refNo);
        const badge = !m.available ? '<span class="cardBadge soon">Coming soon</span>'
            : (m.type === "series" ? '<span class="cardBadge">Series</span>' : "");
        return `<article class="movieCard" style="--i:${i || 0}">
            <a class="cardLink" href="${movieUrl(m.refNo)}" aria-label="${esc(m.title)}">
                <div class="cardThumb"><img src="${esc(m.thumbnail || PLACEHOLDER)}" alt="${esc(m.title)}" loading="lazy" decoding="async">${badge}<span class="cardPlay">${ICON_PLAY}</span></div>
                <div class="cardInfo"><h3>${esc(m.title)}</h3><p>${meta(m)}</p></div>
            </a>
            <button type="button" class="cardWl ${on ? "on" : ""}" data-wl="${esc(m.refNo)}" aria-pressed="${on}" title="${on ? "Remove from watchlist" : "Add to watchlist"}">${ICON_WL}</button>
        </article>`;
    }

    const skeletonCard = (i) => `<div class="movieCard skeleton" style="--i:${i || 0}"><div class="cardThumb"></div><div class="line"></div><div class="line s"></div></div>`;

    function stateHTML(title, text, extra) {
        return `<div class="state"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z"/></svg><h3>${esc(title)}</h3><p>${esc(text || "")}</p>${extra || ""}</div>`;
    }

    // ---------------------------------------------------------------- watchlist buttons ([data-wl])
    function syncWatchlist() {
        $$("[data-wl]").forEach((b) => {
            const on = Store.watchlist.has(b.dataset.wl);
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", String(on));
            if (b.classList.contains("cardWl")) b.title = on ? "Remove from watchlist" : "Add to watchlist";
            const label = $(".wlLabel", b);
            if (label) label.textContent = on ? "In watchlist" : "Watchlist";
            const text = $(".wlText", b);
            if (text) text.textContent = on ? "IN WATCHLIST" : "WATCHLIST";
        });
        const n = Store.watchlist.all().length;
        const badge = $("#wlCount");
        if (badge) { badge.textContent = n; badge.hidden = n === 0; }
    }

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-wl]");
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const on = Store.watchlist.toggle(btn.dataset.wl);
        toast(on ? "Added to your watchlist" : "Removed from your watchlist");
    });
    document.addEventListener("watchlist:change", syncWatchlist);

    // ---------------------------------------------------------------- toast
    function toast(msg, ms) {
        const box = $("#toasts");
        if (!box) return;
        const t = document.createElement("div");
        t.className = "toast";
        t.textContent = msg;
        box.appendChild(t);
        while (box.children.length > 3) box.firstChild.remove();
        setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 320); }, ms || 2400);
    }

    // ---------------------------------------------------------------- images: fade in + fallback
    document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.classList.add("loaded"); }, true);
    document.addEventListener("error", (e) => {
        const img = e.target;
        if (img.tagName === "IMG" && !img.dataset.fallback) { img.dataset.fallback = "1"; img.src = PLACEHOLDER; }
    }, true);

    // ---------------------------------------------------------------- infinite feed
    class Feed {
        constructor(o) {
            Object.assign(this, { pageSize: 12, token: 0, loading: false, done: false, count: 0, ctrl: null }, o);
            if ("IntersectionObserver" in window && this.sentinel) {
                this.io = new IntersectionObserver((es) => { if (es[0].isIntersecting) this.next(); }, { rootMargin: "700px 0px" });
                this.io.observe(this.sentinel);
            }
        }
        skeletons(n) { this.grid.insertAdjacentHTML("beforeend", Array.from({ length: n }, (_, i) => skeletonCard(i)).join("")); }
        clearSkeletons() { $$(".skeleton", this.grid).forEach((el) => el.remove()); }
        async reset() {
            this.token++;
            if (this.ctrl) this.ctrl.abort();
            Object.assign(this, { loading: false, done: false, count: 0 });
            this.grid.innerHTML = "";
            this.status.innerHTML = "";
            await this.next();
        }
        async next() {
            if (this.loading || this.done) return;
            this.loading = true;
            const token = this.token;
            this.ctrl = new AbortController();
            this.status.innerHTML = "";
            this.skeletons(this.count ? 3 : Math.min(this.pageSize, 6));
            try {
                const batch = await this.fetchPage({ skip: this.count, limit: this.pageSize, signal: this.ctrl.signal });
                if (token !== this.token) return;
                this.clearSkeletons();
                this.grid.insertAdjacentHTML("beforeend", batch.map((m, i) => card(m, i)).join(""));
                this.count += batch.length;
                if (batch.length < this.pageSize) this.done = true;
                if (this.count === 0) this.status.innerHTML = this.empty || stateHTML("Nothing found", "Try a different search.");
                else if (!this.done && !this.io) {
                    this.status.innerHTML = '<button class="btn ghost loadMore" type="button">Load more</button>';
                    this.status.firstChild.onclick = () => this.next();
                }
                if (this.onUpdate) this.onUpdate(this.count, this.done);
                requestAnimationFrame(() => {
                    if (!this.done && this.io && this.sentinel.getBoundingClientRect().top < window.innerHeight + 700) this.next();
                });
            } catch (e) {
                if (token !== this.token || e.name === "AbortError") return;
                this.clearSkeletons();
                this.status.innerHTML = stateHTML("Couldn't load movies", "Check that the Movie API is running, then try again.",
                    '<button class="btn primary" type="button" data-retry>Try again</button>');
                $("[data-retry]", this.status).onclick = () => this.next();
                if (this.onUpdate) this.onUpdate(this.count, this.done, true);
            } finally {
                if (token === this.token) this.loading = false;
            }
        }
    }

    // ---------------------------------------------------------------- header: scroll effect + live search
    function initHeader() {
        const header = $("#siteHeader");
        if (header) {
            const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 16);
            onScroll();
            window.addEventListener("scroll", onScroll, { passive: true });
        }
    }

    function initSearch() {
        const input = $("#navSearch"), box = $("#suggest");
        if (!input || !box) return;
        let active = -1, ctrl = null;
        const links = () => $$(".sItem, .sAll", box);
        const close = () => { box.hidden = true; active = -1; };
        const setActive = (n) => { links().forEach((l, i) => l.classList.toggle("active", i === n)); active = n; };
        const go = (q) => { window.location.href = browseUrl("q=" + encodeURIComponent(q)); };

        const run = debounce(async () => {
            const q = input.value.trim();
            if (q.length < 2) return close();
            if (ctrl) ctrl.abort();
            ctrl = new AbortController();
            try {
                const res = await Api.search({ q, limit: 6 }, ctrl.signal);
                if (input.value.trim() !== q) return;
                box.innerHTML = (res.length
                    ? res.map((m) => `<a class="sItem" role="option" href="${movieUrl(m.refNo)}"><img src="${esc(m.thumbnail || PLACEHOLDER)}" alt=""><span><b>${esc(m.title)}</b><small>${meta(m)}</small></span></a>`).join("")
                    : '<div class="sNone">No matches</div>')
                    + `<a class="sAll" href="${browseUrl("q=" + encodeURIComponent(q))}">See all results for “${esc(q)}”</a>`;
                box.hidden = false;
                active = -1;
            } catch (e) { if (e.name !== "AbortError") close(); }
        }, 220);

        input.addEventListener("input", run);
        input.addEventListener("focus", () => { if (box.children.length && input.value.trim().length >= 2) box.hidden = false; });
        input.addEventListener("keydown", (e) => {
            const items = links();
            if (e.key === "ArrowDown" && items.length) { e.preventDefault(); setActive((active + 1) % items.length); }
            else if (e.key === "ArrowUp" && items.length) { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
            else if (e.key === "Enter") {
                e.preventDefault();
                if (active >= 0 && items[active]) window.location.href = items[active].href;
                else if (input.value.trim()) go(input.value.trim());
            } else if (e.key === "Escape") { close(); input.blur(); }
        });
        document.addEventListener("click", (e) => { if (!e.target.closest("#navSearchWrap")) close(); });
        document.addEventListener("keydown", (e) => {
            if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); input.select(); }
        });
        const preset = new URLSearchParams(location.search).get("q");
        if (preset && /browse\.html$/.test(location.pathname)) input.value = preset;
    }

    window.UI = { movieUrl, browseUrl, esc, debounce, $, $$, cap, fmtTime, PLACEHOLDER, card, skeletonCard, stateHTML, toast, Feed, syncWatchlist, meta };
    window.Store = Store;

    let booted = false;
    function boot() { if (booted) return; booted = true; initHeader(); initSearch(); syncWatchlist(); }
    document.addEventListener("DOMContentLoaded", boot);
    if (document.readyState !== "loading") boot();
})();
