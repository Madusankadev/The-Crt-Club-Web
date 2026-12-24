(function () {
    "use strict";
    const { Api, UI, Store } = window;
    const $ = (id) => document.getElementById(id);
    const grid = $("wlGrid"), status = $("wlStatus"), info = $("wlInfo"), clearBtn = $("wlClear");

    function updateInfo() {
        const n = grid.querySelectorAll(".movieCard:not(.removing)").length;
        info.textContent = n ? `${n} saved title${n === 1 ? "" : "s"} · saved in this browser` : "Nothing saved yet";
        clearBtn.hidden = n === 0;
        if (!n) {
            status.innerHTML = UI.stateHTML("Your watchlist is empty", "Tap the + on any movie to save it here.",
                '<a class="btn primary" href="browse.html">Find something to watch</a>');
        }
    }

    async function load() {
        const refs = Store.watchlist.all();
        if (!refs.length) { grid.innerHTML = ""; return updateInfo(); }
        grid.innerHTML = refs.map((_, i) => UI.skeletonCard(i)).join("");
        const results = await Promise.allSettled(refs.map((r) => Api.movie(r)));
        const movies = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
        grid.innerHTML = movies.map((m, i) => UI.card(m, i)).join("");
        if (results.some((r) => r.status === "rejected" && r.reason && r.reason.status !== 404)) {
            status.innerHTML = UI.stateHTML("Some titles couldn't load", "The movie service may be offline.");
        }
        updateInfo();
    }

    // removing a card with the button fades it out
    document.addEventListener("watchlist:change", (e) => {
        const ref = e.detail && e.detail.ref;
        if (!ref || e.detail.on) return;
        const btn = grid.querySelector(`[data-wl="${CSS.escape(ref)}"]`);
        const card = btn && btn.closest(".movieCard");
        if (!card) return;
        card.classList.add("removing");
        setTimeout(() => { card.remove(); updateInfo(); }, 330);
    });

    clearBtn.addEventListener("click", () => {
        if (confirm("Remove all titles from your watchlist?")) { Store.watchlist.clear(); grid.innerHTML = ""; updateInfo(); }
    });

    load();
})();
