/* Builds the parts that every page shares: header, footer, mobile menu and the popup area. */
(function () {
    "use strict";
    var cfg = window.APP_CONFIG || {};
    var site = cfg.siteName || "Movies";
    var page = document.body.getAttribute("data-page") || "";
    var title = document.body.getAttribute("data-title");
    if (title) { document.title = title + " - " + site; }

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function active(name) { return page === name ? " active" : ""; }

    var header = document.createElement("header");
    header.id = "siteHeader";
    header.innerHTML =
        '<div class="headerSection container">' +
        '<a class="logo" href="index.html" aria-label="' + esc(site) + ' home">' +
        '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#f4f5f8"/><path d="M12 9.5v13l11-6.5z" fill="#1d1f2b"/></svg>' +
        '<span>' + esc(site) + '</span></a>' +
        '<nav class="mainNav" aria-label="Main">' +
        '<a href="index.html" class="navLink' + active("home") + '">Home</a>' +
        '<a href="browse.html" class="navLink' + active("browse") + '">Browse</a>' +
        '<a href="watchlist.html" class="navLink' + active("watchlist") + '">Watchlist<span class="navCount" id="wlCount" hidden>0</span></a></nav>' +
        '<div class="navSearch" id="navSearchWrap"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input id="navSearch" type="search" placeholder="Search movies, actors…" autocomplete="off" aria-label="Search" aria-controls="suggest">' +
        '<kbd>/</kbd><div class="suggest" id="suggest" role="listbox" hidden></div></div></div>';
    document.body.insertBefore(header, document.body.firstChild);

    var app = document.getElementById("app");
    var footer = document.createElement("footer");
    footer.className = "siteFooter container";
    footer.innerHTML = '<span>© ' + esc(site) + '</span><span>Press <kbd>/</kbd> to search</span>';
    app.parentNode.insertBefore(footer, app.nextSibling);

    var nav = document.createElement("nav");
    nav.className = "bottomNav";
    nav.setAttribute("aria-label", "Mobile");
    nav.innerHTML =
        '<a href="index.html" class="' + active("home").trim() + '"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>Home</a>' +
        '<a href="browse.html" class="' + active("browse").trim() + '"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>Browse</a>' +
        '<a href="watchlist.html" class="' + active("watchlist").trim() + '"><svg viewBox="0 0 24 24"><path d="M6 4h12v17l-6-4-6 4z"/></svg>Watchlist</a>';
    footer.parentNode.insertBefore(nav, footer.nextSibling);

    var toasts = document.createElement("div");
    toasts.className = "toasts";
    toasts.id = "toasts";
    toasts.setAttribute("aria-live", "polite");
    document.body.appendChild(toasts);
})();
