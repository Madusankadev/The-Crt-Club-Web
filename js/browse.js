(function () {
    "use strict";
    const { Api, UI } = window;
    const $ = (id) => document.getElementById(id);
    const DEFAULTS = { q: "", sort: "newest", type: "", year: "", star: "", tag: "" };
    const LABELS = { q: "Search", sort: "Sort", type: "Type", year: "Year", star: "Actor", tag: "Tag" };
    const SORT_NAMES = { newest: "Newest", oldest: "Oldest", title_asc: "Title A–Z", title_desc: "Title Z–A", largest: "Largest file", longest: "Longest" };

    const params = new URLSearchParams(location.search);
    const f = Object.assign({}, DEFAULTS);
    Object.keys(DEFAULTS).forEach((k) => { if (params.get(k)) f[k] = params.get(k); });
    if (!SORT_NAMES[f.sort]) f.sort = "newest";

    const els = { q: $("fQ"), sort: $("fSort"), type: $("fType"), year: $("fYear"), star: $("fStar") };
    Object.keys(els).forEach((k) => { els[k].value = f[k]; });

    const feed = new UI.Feed({
        grid: $("results"), status: $("resultsStatus"), sentinel: $("sentinel"), pageSize: 24,
        fetchPage: ({ skip, limit, signal }) => Api.search({
            q: f.q, sort: f.sort, type: f.type, year: f.year, star: f.star, tag: f.tag, skip, limit,
        }, signal),
        get empty() {
            return UI.stateHTML("No movies match", "Try removing a filter or searching for something else.",
                '<button class="btn ghost" type="button" id="emptyReset">Clear filters</button>');
        },
        onUpdate(count, done, failed) {
            const info = $("resultInfo");
            if (failed) info.textContent = "Couldn't load results";
            else if (!count) info.textContent = "No results";
            else info.textContent = `${count}${done ? "" : "+"} title${count === 1 ? "" : "s"}`;
            const reset = $("emptyReset");
            if (reset) reset.onclick = clearAll;
        },
    });

    function syncUrl() {
        const sp = new URLSearchParams();
        Object.keys(DEFAULTS).forEach((k) => { if (f[k] && f[k] !== DEFAULTS[k]) sp.set(k, f[k]); });
        const qs = sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
    }

    function renderActive() {
        const items = Object.keys(DEFAULTS).filter((k) => f[k] && f[k] !== DEFAULTS[k]).map((k) =>
            `<span class="removeChip"><b>${LABELS[k]}:</b> ${UI.esc(k === "sort" ? SORT_NAMES[f[k]] : f[k])}<button type="button" data-clear="${k}" aria-label="Remove ${LABELS[k]} filter">×</button></span>`);
        if (items.length > 1) items.push('<span class="removeChip clearAll" data-clear="all" role="button" tabindex="0">Clear all</span>');
        $("activeFilters").innerHTML = items.join("");
        document.querySelectorAll("#tagChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.tag === f.tag));
    }

    function apply() {
        syncUrl();
        renderActive();
        $("resultInfo").textContent = "Loading…";
        feed.reset();
    }

    function setFilter(key, value) {
        f[key] = value;
        if (els[key]) els[key].value = value;
        apply();
    }

    function clearAll() {
        Object.assign(f, DEFAULTS);
        Object.keys(els).forEach((k) => { els[k].value = f[k]; });
        apply();
    }

    // inputs
    const typed = UI.debounce(apply, 380);
    els.q.addEventListener("input", () => { f.q = els.q.value.trim(); typed(); });
    els.star.addEventListener("input", () => { f.star = els.star.value.trim(); typed(); });
    els.year.addEventListener("input", () => { f.year = els.year.value.trim(); typed(); });
    els.sort.addEventListener("change", () => setFilter("sort", els.sort.value));
    els.type.addEventListener("change", () => setFilter("type", els.type.value));

    $("activeFilters").addEventListener("click", (e) => {
        const b = e.target.closest("[data-clear]");
        if (!b) return;
        if (b.dataset.clear === "all") clearAll();
        else setFilter(b.dataset.clear, DEFAULTS[b.dataset.clear]);
    });

    // tag chips + actor suggestions (loaded from the API)
    Api.tags().then((tags) => {
        $("tagChips").innerHTML = tags.map((t) =>
            `<button type="button" class="chip" data-tag="${UI.esc(t.tagValue)}">${UI.esc(t.tagValue)}</button>`).join("");
        renderActive();
    }).catch(() => { });
    $("tagChips").addEventListener("click", (e) => {
        const c = e.target.closest(".chip");
        if (c) setFilter("tag", f.tag === c.dataset.tag ? "" : c.dataset.tag);
    });
    Api.stars().then((stars) => {
        $("starList").innerHTML = stars.map((s) => `<option value="${UI.esc(s.name)}"></option>`).join("");
    }).catch(() => { });

    renderActive();
    feed.reset();
})();
