# Movie website (static: HTML + CSS + JavaScript only)

No server needed. The pages call your Movie API from the visitor's browser.

## Settings
Edit **config.js** (the only file with settings):
- `apiBase`  : address of the API, for example `https://video.thecrtclub.online:8443`
- `siteName` : name shown in the header

## Try it on your PC
Open a terminal in this folder and run:   python -m http.server 5500
Then open http://localhost:5500
(The API must allow this address: CORS_ORIGINS in the API's .env must contain http://localhost:5500 or *)

## Put it online (free)
Upload ALL files and folders to GitHub Pages, Cloudflare Pages or Netlify.
The videos never go through these hosts. They stream straight from your API server.

## Files
index.html       home            browse.html     search and filters
movie.html       player          watchlist.html  saved titles
404.html         not found page  config.js       settings
css/             styles          js/             api.js (talks to the API), ui.js (shared parts),
                                                 layout.js (header/footer), one script per page
