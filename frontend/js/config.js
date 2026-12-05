/*
  Runtime configuration — the only file you need to edit when deploying.

  apiBase      "same-origin"  → the assistant API runs on this same site (Netlify Function, netlify.toml).
               "https://…"   → a separately hosted FastAPI backend (e.g. on Render).
               ""            → offline demo mode in the browser (curated answers, no LLM).
  githubUser   GitHub username for the live repository explorer.
  ghCacheMins  How long the GitHub API response is cached in the visitor's browser.
*/
window.SPANDAN_CONFIG = {
  apiBase: "same-origin",
  githubUser: "SpandanBhoiIITM",
  ghCacheMins: 60
};
