(function () {
    "use strict";
    const { Api, UI, Store } = window;
    const $ = (id) => document.getElementById(id);
    // The movie is chosen by the address:  movie.html?ref=MOV-XXXXXXXXXX&ep=2
    const query = new URLSearchParams(location.search);
    const ref = query.get("ref") || "";
    const video = $("moviePlayer"), player = $("player"), overlay = $("playerOverlay"), page = $("moviePageContent");
    let movie = null;
    let episode = 1, lastSave = 0, resumeAt = 0;

    // ============================================================ load + render
    async function init() {
        try {
            if (!ref) throw Object.assign(new Error("no ref"), { status: 404 });
            movie = await Api.movie(ref);
        } catch (e) {
            return showOverlay(e.status === 404 ? "Movie not found" : "Couldn't reach the movie service",
                e.status === 404 ? "This title may have been removed." : "Check that the Movie API is running.",
                e.status === 404 ? "" : '<button class="btn primary" id="ovRetry">Try again</button>');
        }
        render();
        loadRelated();
    }

    function render() {
        document.title = `${movie.title}${movie.year ? " (" + movie.year + ")" : ""} - ${window.APP_CONFIG.siteName}`;
        $("title").textContent = movie.title;
        const eps = movie.episodes || [];
        $("year").textContent = [movie.year, UI.cap(movie.type), eps.length > 1 ? eps.length + " episodes" : "",
            movie.originalTitle && movie.originalTitle !== movie.title ? "Original: " + movie.originalTitle : ""]
            .filter(Boolean).join(" · ");

        $("badges").innerHTML = (movie.tags || []).map((t, i) =>
            `<a href="${UI.browseUrl("tag=" + encodeURIComponent(t.tagValue))}" style="--i:${i}"><span class="fillTag">${UI.esc(t.tagValue)}</span></a>`).join("");
        $("desc").textContent = movie.description || "";

        const facts = [];
        if (movie.director) facts.push(["Director", `<a href="${UI.browseUrl("q=" + encodeURIComponent(movie.director))}">${UI.esc(movie.director)}</a>`]);
        if ((movie.stars || []).length) facts.push(["Cast", movie.stars.map((s) =>
            `<a href="${UI.browseUrl("star=" + encodeURIComponent(s.name))}">${UI.esc(s.name)}</a>`).join(", ")]);
        $("facts").innerHTML = facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");

        setupLike();
        UI.syncWatchlist();
        setupPlayer();
    }

    // ============================================================ player
    function showOverlay(title, text, extra) {
        overlay.innerHTML = `<div><h3>${UI.esc(title)}</h3><p>${UI.esc(text)}</p>${extra || ""}<a class="btn ghost" href="browse.html" style="display:inline-block;margin-left:8px">Browse movies</a></div>`;
        overlay.hidden = false;
        player.classList.add("noVideo");
        player.classList.remove("buffering");
        const retry = $("ovRetry");
        if (retry) retry.onclick = () => location.reload();
    }

    function chooseEpisode() {
        const eps = movie.episodes || [];
        const wanted = Number(new URLSearchParams(location.search).get("ep"));
        const saved = Store.progress.get(ref);
        if (eps.includes(wanted)) return wanted;
        if (saved && eps.includes(saved.ep)) return saved.ep;
        return eps[0] || 1;
    }

    function setupPlayer() {
        if (movie.thumbnail) video.poster = movie.thumbnail;
        if (!movie.available) {
            video.removeAttribute("controls");
            return showOverlay("Coming soon", "This title hasn't been uploaded yet. Check back later.");
        }
        setupEpisodes();
        loadEpisode(chooseEpisode(), false);
    }

    function loadEpisode(n, autoplay) {
        episode = n;
        overlay.hidden = true;
        player.classList.remove("noVideo");
        player.classList.add("buffering");
        const saved = Store.progress.get(ref);
        resumeAt = saved && saved.ep === n ? saved.t : 0;
        video.src = Api.streamUrl(ref, n);
        video.load();
        if (autoplay) video.play().catch(() => { });
        document.querySelectorAll(".epBtn").forEach((b) => b.classList.toggle("active", Number(b.dataset.ep) === n));
        const url = new URL(location.href);
        if ((movie.episodes || []).length > 1) url.searchParams.set("ep", n);
        history.replaceState(null, "", url);
    }

    function setupEpisodes() {
        const eps = movie.episodes || [];
        const box = $("episodes");
        if (eps.length < 2) return;
        box.innerHTML = `<h2>Episodes</h2><div class="epList">${eps.map((n) =>
            `<button type="button" class="epBtn" data-ep="${n}">${n}</button>`).join("")}</div>`;
        box.hidden = false;
        box.addEventListener("click", (e) => {
            const b = e.target.closest(".epBtn");
            if (b && Number(b.dataset.ep) !== episode) loadEpisode(Number(b.dataset.ep), true);
        });
    }

    video.addEventListener("loadedmetadata", () => {
        if (resumeAt > 5 && video.duration && resumeAt < video.duration - 15) {
            video.currentTime = resumeAt;
            UI.toast("Resumed from " + UI.fmtTime(resumeAt));
        }
        resumeAt = 0;
    });
    video.addEventListener("waiting", () => player.classList.add("buffering"));
    ["playing", "canplay", "seeked"].forEach((ev) => video.addEventListener(ev, () => player.classList.remove("buffering")));
    video.addEventListener("error", () => {
        if (!video.getAttribute("src")) return;
        showOverlay("Couldn't load the video", "The server or Telegram may be busy. Please try again.", '<button class="btn primary" id="ovRetry">Try again</button>');
    });
    video.addEventListener("timeupdate", () => {
        const now = Date.now();
        if (now - lastSave < 4000 || !video.duration) return;
        lastSave = now;
        Store.progress.set(ref, { ep: episode, t: video.currentTime, d: video.duration });
    });
    video.addEventListener("ended", () => {
        const eps = movie.episodes || [], i = eps.indexOf(episode);
        if (i >= 0 && i < eps.length - 1) { UI.toast("Next episode…"); loadEpisode(eps[i + 1], true); }
        else Store.progress.remove(ref);
    });

    // ============================================================ tools: theater, fullscreen, keyboard
    const tTheater = $("tTheater");
    function setTheater(on) {
        page.classList.toggle("theater", on);
        tTheater.setAttribute("aria-pressed", String(on));
        tTheater.classList.toggle("playerToolSelected", on);
        Store.pref.set("theater", on);
        if (on) window.scrollTo({ top: 0, behavior: "smooth" });
    }
    function toggleFull() {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (player.requestFullscreen) player.requestFullscreen().catch(() => { });
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    }
    tTheater.addEventListener("click", () => setTheater(!page.classList.contains("theater")));
    $("tFull").addEventListener("click", toggleFull);
    if (Store.pref.get("theater", false) && window.innerWidth > 820) setTheater(true);

    document.addEventListener("keydown", (e) => {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
        const seek = (s) => { video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + s)); };
        switch (e.key.toLowerCase()) {
            case "t": setTheater(!page.classList.contains("theater")); break;
            case "f": toggleFull(); break;
            case "m": video.muted = !video.muted; break;
            case "k": video.paused ? video.play() : video.pause(); break;
            case "j": seek(-10); break;
            case "l": seek(10); break;
            case "arrowleft": if (document.activeElement !== video) seek(-5); break;
            case "arrowright": if (document.activeElement !== video) seek(5); break;
            default: return;
        }
    });

    // ============================================================ like / share
    function setupLike() {
        const btn = $("bLike");
        const paint = () => {
            const on = Store.likes.has(ref);
            btn.classList.toggle("on", on);
            btn.setAttribute("aria-pressed", String(on));
            $("likeLabel").textContent = on ? "Liked" : "Like";
        };
        btn.onclick = () => { Store.likes.toggle(ref); paint(); };
        paint();
    }
    $("bShare").addEventListener("click", async () => {
        const url = new URL(UI.movieUrl(ref), location.href).href;
        try {
            if (navigator.share) await navigator.share({ title: movie.title, url });
            else { await navigator.clipboard.writeText(url); UI.toast("Link copied"); }
        } catch (e) { /* cancelled */ }
    });

    // ============================================================ related
    async function loadRelated() {
        const box = $("related");
        box.innerHTML = Array.from({ length: 4 }, (_, i) => UI.skeletonCard(i)).join("");
        try {
            const tag = movie.tags && movie.tags[0] && movie.tags[0].tagValue;
            let items = tag ? await Api.search({ tag, limit: 9, sort: "newest" }) : [];
            items = items.filter((m) => m.refNo !== ref);
            if (items.length < 6) {
                const more = (await Api.movies({ limit: 12 })).filter((m) => m.refNo !== ref && !items.some((x) => x.refNo === m.refNo));
                items = items.concat(more);
            }
            box.innerHTML = items.slice(0, 8).map((m, i) => UI.card(m, i)).join("") || '<p class="muted">Nothing else yet.</p>';
        } catch (e) { box.innerHTML = '<p class="muted">Couldn\'t load suggestions.</p>'; }
    }

    init();
})();
