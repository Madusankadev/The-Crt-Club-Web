(function () {
    "use strict";
    const { Api, UI, Store } = window;
    const $ = (id) => document.getElementById(id);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ======================================================= HERO SLIDER
    const media = $("heroMedia"), content = $("heroContent"), dotsBox = $("heroDots");
    const layers = Array.from(media.querySelectorAll(".heroImg"));
    let slides = [], idx = 0, layer = 0;

    const ICON_PLAY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" height="40px" width="40px" fill="#1d1f2b"><path d="M13.33,31.58V8.25L31.67,19.92L13.33,31.58Z"/></svg>';
    const ICON_PLUS = '<svg class="ic-plus" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="#b6b9c6"><path d="M18.61,21.39H8.33V18.61H18.61V8.33h2.78V18.61H31.67v2.78H21.39V31.67H18.61V21.39Z"/></svg><svg class="ic-minus" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="#b6b9c6"><path d="M8.33 18.61h23.34v2.78H8.33z"/></svg>';
    const ICON_INFO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="#b6b9c6"><path d="M18.61 28.33h2.78V18.06h-2.78v10.27zM20 15.28a1.46 1.46 0 1 0 0-2.92 1.46 1.46 0 0 0 0 2.92zM20 36.67a16.2 16.2 0 0 1-6.5-1.3 16.8 16.8 0 0 1-8.87-8.87 16.6 16.6 0 0 1 0-13 16.8 16.8 0 0 1 8.87-8.87 16.6 16.6 0 0 1 13 0 16.8 16.8 0 0 1 8.87 8.87 16.6 16.6 0 0 1 0 13 16.8 16.8 0 0 1-8.87 8.87 16.2 16.2 0 0 1-6.5 1.3z"/></svg>';
    const ICON_SHARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#b6b9c6"><path d="M12 3l5 5h-3.5v7h-3V8H7l5-5zM5 18h14v2.5H5z"/></svg>';

    function heroHTML(m) {
        const eps = (m.episodes || []).length;
        const tagLinks = (m.tags || []).slice(0, 4).map((t) =>
            `<a href="${UI.browseUrl("tag=" + encodeURIComponent(t.tagValue))}" class="tagLink">${UI.esc(t.tagValue)}</a>`).join(", ");
        const play = m.available
            ? `<a class="playBtn" href="${UI.movieUrl(m.refNo)}">${ICON_PLAY} PLAY</a>`
            : `<span class="playBtn disabled">COMING SOON</span>`;
        return `
            <h1 class="heroTitle">${UI.esc(m.title)}</h1>
            <div class="heroTagContainer">
                <span class="lineTag">${UI.esc(UI.cap(m.type).toUpperCase())}</span>
                <span class="fillTag ${m.available ? "" : "soon"}">${m.available ? "Ready to stream" : "Coming soon"}</span>
                ${m.year ? `<span class="tag">${UI.esc(m.year)}</span>` : ""}
                ${eps > 1 ? `<span class="tag">${eps} episodes</span>` : ""}
            </div>
            ${tagLinks ? `<p class="HerotagLinks">${tagLinks}</p>` : ""}
            ${play}
            <div class="heroTools">
                <button class="heroToolBtn wl" type="button" data-wl="${UI.esc(m.refNo)}">${ICON_PLUS}<span class="wlText">WATCHLIST</span></button>
                <a class="heroToolBtn" href="${UI.movieUrl(m.refNo)}">${ICON_INFO}DETAILS</a>
                <button class="heroToolBtn" type="button" data-share="${UI.esc(m.refNo)}">${ICON_SHARE}SHARE</button>
            </div>
            ${m.description ? `<p class="desc">${UI.esc(m.description)}</p>` : ""}`;
    }

    function showSlide(i) {
        idx = i;
        const m = slides[i];
        const next = layers[layer ^ 1], prev = layers[layer];
        layer ^= 1;
        next.classList.remove("show");
        next.src = m.thumbnail;
        void next.offsetWidth;                 // restart the slow-zoom animation
        next.classList.add("show");
        prev.classList.remove("show");

        content.classList.remove("in");
        content.innerHTML = heroHTML(m);
        void content.offsetWidth;
        content.classList.add("in");
        UI.syncWatchlist();

        dotsBox.querySelectorAll(".dot").forEach((d, k) => {
            d.classList.toggle("active", k === i);
            d.setAttribute("aria-selected", String(k === i));
        });
    }

    function setupHero(items) {
        slides = items.filter((m) => m.available && m.thumbnail).slice(0, 5);
        if (!slides.length) slides = items.filter((m) => m.thumbnail).slice(0, 5);
        if (!slides.length) {
            content.innerHTML = `<h1 class="heroTitle">Welcome</h1><p class="desc">Upload a movie to your Telegram channel and it will appear here.</p>`;
            content.classList.add("in");
            return;
        }
        dotsBox.innerHTML = slides.length > 1
            ? slides.map((m, k) => `<button class="dot" role="tab" aria-label="Show ${UI.esc(m.title)}"><i></i></button>`).join("") : "";
        dotsBox.addEventListener("click", (e) => {
            const dot = e.target.closest(".dot");
            if (!dot) return;
            const k = Array.from(dotsBox.children).indexOf(dot);
            if (k !== idx) showSlide(k);
        });
        // the active dot's fill animation ends -> go to the next slide (pauses on hover)
        if (!reduceMotion) {
            dotsBox.addEventListener("animationend", (e) => {
                if (e.animationName === "dotFill" && slides.length > 1) showSlide((idx + 1) % slides.length);
            });
        }
        showSlide(0);
    }

    document.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-share]");
        if (!btn) return;
        const url = new URL(UI.movieUrl(btn.dataset.share), location.href).href;
        const title = (slides[idx] && slides[idx].title) || document.title;
        try {
            if (navigator.share) await navigator.share({ title, url });
            else { await navigator.clipboard.writeText(url); UI.toast("Link copied"); }
        } catch (err) { /* cancelled */ }
    });

    // ======================================================= CONTINUE WATCHING
    async function setupContinue() {
        const saved = Object.entries(Store.progress.all())
            .filter(([, p]) => p && p.t > 5 && p.d)
            .sort((a, b) => b[1].at - a[1].at).slice(0, 6);
        if (!saved.length) return;
        const results = await Promise.allSettled(saved.map(([ref]) => Api.movie(ref)));
        const cards = [];
        results.forEach((r, i) => {
            if (r.status !== "fulfilled" || !r.value.available) return;
            const m = r.value, p = saved[i][1];
            const pct = Math.min(100, Math.round((p.t / p.d) * 100));
            cards.push(`<a class="continueCard movieCard" style="--i:${cards.length}" href="${UI.movieUrl(m.refNo, p.ep || 1)}">
                <div class="cardThumb"><img src="${UI.esc(m.thumbnail || UI.PLACEHOLDER)}" alt="${UI.esc(m.title)}" loading="lazy">
                <span class="cardPlay"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg></span>
                <div class="bar"><i style="width:${pct}%"></i></div></div>
                <div class="cardInfo"><h3>${UI.esc(m.title)}</h3><p>${(m.episodes || []).length > 1 ? "Episode " + (p.ep || 1) + " · " : ""}Resume at ${UI.fmtTime(p.t)}</p></div></a>`);
        });
        if (!cards.length) return;
        $("continueRow").innerHTML = cards.join("");
        $("continueSection").hidden = false;
    }

    // ======================================================= TAG STRIP
    async function setupTags() {
        try {
            const tags = await Api.tags();
            $("tagStrip").innerHTML = tags.slice(0, 24).map((t, i) =>
                `<a class="chip" style="--i:${i}" href="${UI.browseUrl("tag=" + encodeURIComponent(t.tagValue))}">${UI.esc(t.tagValue)}</a>`).join("");
        } catch (e) { /* optional */ }
    }

    // ======================================================= NEW UPLOADS GRID (+ search)
    const input = $("searchMovie"), clearBtn = $("clearSearch"), title = $("gridTitle");
    let query = "";

    const feed = new UI.Feed({
        grid: $("newUploads"), status: $("gridStatus"), sentinel: $("sentinel"), pageSize: 12,
        fetchPage: ({ skip, limit, signal }) => Api.search({ q: query, sort: "newest", skip, limit }, signal),
        get empty() {
            return UI.stateHTML(query ? "No results" : "No movies yet",
                query ? `Nothing matches “${query}”. Try a title or an actor name.` : "Create a movie in the API and upload its video to Telegram.");
        },
    });

    const applySearch = UI.debounce(() => {
        const q = input.value.trim();
        clearBtn.hidden = !q;
        if (q === query) return;
        query = q;
        title.textContent = q ? `Results for “${q}”` : "New Uploaded";
        feed.reset();
    }, 320);
    input.addEventListener("input", applySearch);
    clearBtn.addEventListener("click", () => { input.value = ""; applySearch(); input.focus(); });

    // ======================================================= START
    feed.reset();
    Api.movies({ sort: "newest", limit: 12 }).then(setupHero).catch(() => {
        content.innerHTML = `<h1 class="heroTitle">Welcome</h1><p class="desc">The movie service isn't reachable right now.</p>`;
        content.classList.add("in");
    });
    setupTags();
    setupContinue();
})();
