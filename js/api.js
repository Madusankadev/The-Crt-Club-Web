/* Small client for the Movie REST API (runs in the browser, different origin) */
(function () {
    "use strict";
    const BASE = ((window.APP_CONFIG && window.APP_CONFIG.apiBase) || "").replace(/\/$/, "");

    async function request(path, params, signal) {
        const url = new URL(BASE + path, window.location.origin);
        Object.entries(params || {}).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
        });
        const res = await fetch(url, { headers: { Accept: "application/json" }, signal });
        if (!res.ok) {
            const err = new Error("API error " + res.status);
            err.status = res.status;
            throw err;
        }
        return res.json();
    }

    window.Api = {
        base: BASE,
        // newest first list (no filters)
        movies: (params, signal) => request("/movies", params, signal),
        // q = title OR actor; also title, star, year, type, director, tag, sort, limit, skip
        search: (params, signal) => request("/movies/search", params, signal),
        movie: (ref, signal) => request("/movies/" + encodeURIComponent(ref), null, signal),
        tags: (signal) => request("/tags", null, signal),
        stars: (signal) => request("/stars", null, signal),
        // the ONLY endpoint that sends video bytes
        streamUrl: (ref, episode) => `${BASE}/movies/${encodeURIComponent(ref)}/stream?episode=${episode || 1}`,
    };
})();
