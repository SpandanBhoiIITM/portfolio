# SPANDAN / INTELLIGENCE IN MOTION

Personal portfolio of **Spandan Bhoi**, an AI engineer, data scientist and creative technologist.

```
spandan-portfolio/
├── frontend/                 static site (deploy to Vercel)
│   ├── index.html
│   ├── css/styles.css
│   ├── js/
│   │   ├── config.js         ← the only file to edit on deploy (backend URL)
│   │   ├── app.js            sections, motion, panel, command palette, smooth scroll
│   │   ├── hero-gl.js        hand-written WebGL sculpture (lazy-loaded)
│   │   ├── constellation.js  3D skills constellation (lazy-loaded)
│   │   ├── assistant.js      Spandan AI chat UI + in-browser demo retrieval
│   │   ├── github.js         live GitHub explorer (cached, rate-limit aware)
│   │   ├── audio.js          generative soundtrack (Web Audio synthesis, no audio files)
│   │   └── playground.js     Neural Lab: MLP + backprop/Adam, k-means++ + elbow, TF-IDF + kernel PCA
│   ├── data/
│   │   ├── portfolio.json    single source of truth: projects, skills, experience, FAQs
│   │   └── github-snapshot.json   fallback if the GitHub API is unreachable
│   ├── assets/               favicon, Open Graph image, resume PDF
│   └── vercel.json
├── backend/                  FastAPI assistant API (deploy to Render)
│   ├── main.py               /api/health, /api/chat — LLM key stays server-side
│   ├── knowledge.py          BM25 retrieval + curated demo answers
│   ├── tests/test_knowledge.py
│   ├── requirements.txt, .env.example, Dockerfile
├── netlify/functions/api.mjs   the assistant API as a Netlify Function (/api/health, /api/chat)
├── netlify.toml              Netlify config: publishes frontend/ + the function
└── render.yaml               (alternative) separate backend on Render
```

## Why there is no React or npm build

The site is plain HTML, CSS and ES modules with **no dependencies and no build step**. The 3D sculpture is custom WebGL with GLSL shaders and simplex noise. Smooth scrolling, the magnetic cursor, text splitting, counters and scroll-linked motion are implemented directly, in place of Three.js, GSAP and Lenis. The result:

* every effect is visible in the source and can be changed in one place,
* first load is small (no framework runtime), and both 3D scenes are lazy-loaded,
* deployment is "upload a folder".

## Run locally

```bash
# 1. Front end (any static server)
cd frontend
python3 -m http.server 8080          # → http://localhost:8080

# 2. Assistant backend (optional; without it the assistant runs in demo mode)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                 # add LLM_API_KEY to enable live mode
uvicorn main:app --reload --port 8000

# 3. Point the front end at the backend
#    frontend/js/config.js → apiBase: "http://localhost:8000"
```

Tests: `python3 backend/tests/test_knowledge.py` (or `pytest backend/tests`).

## Assistant modes

The assistant always shows which mode produced each answer, so it never claims an LLM is running when one isn't.

| Mode | When | What answers |
|---|---|---|
| **Live** | backend reachable and `LLM_API_KEY` set | An LLM answers from passages retrieved from `portfolio.json`. The system prompt forbids inventing facts. |
| **Demo** (backend) | backend reachable, no key | Curated answers and BM25 retrieval, run on the server |
| **Demo** (offline) | `apiBase` empty or backend down | The same curated answers and retrieval, run in the browser |

`LLM_BASE_URL` accepts any OpenAI-compatible endpoint, including OpenAI, OpenRouter, Groq, Together and Gemini's OpenAI endpoint.

## Deploy everything on Netlify (recommended)

The site and the AI assistant deploy together on one free `*.netlify.app` address. The assistant runs as a Netlify Function in `netlify/functions/api.mjs`, so you don't need a separate server.

> Netlify **Drop** (drag-and-drop) only uploads static files and does **not** run functions. Deploy from GitHub as described below.

1. Create a new GitHub repository, then upload the **contents** of `spandan-portfolio/` with *Add file → Upload files*. The repo root must contain `netlify.toml`, `frontend/`, `netlify/` and the rest.
2. In Netlify: *Add new site → Import an existing project → GitHub*, then choose the repo. Netlify reads `netlify.toml`, so leave all build fields as they are and click **Deploy**.
3. The site is now live with the assistant in **demo mode**.
4. To get real AI answers, go to *Site configuration → Environment variables* and add:
   * `LLM_API_KEY`: your API key
   * `LLM_BASE_URL`: the provider's OpenAI-compatible URL. Leave it unset for OpenAI.
   * `LLM_MODEL`: a model name from your provider's documentation
   Then run *Deploys → Trigger deploy*. The status box in the hero changes to `live · <model>`.
5. Rename the site under *Site configuration → Change site name*, e.g. `spandan-bhoi.netlify.app`.

Checks after deploying:
* `https://<site>.netlify.app/api/health` returns `{"status":"ok","mode":"live"|"demo"}`.
* Netlify Functions stop at about 10 seconds. The function cuts the LLM call off at 9 seconds and falls back to a curated answer, labelled as a fallback, so visitors never wait for nothing.

Test locally with the Netlify CLI: `npm i -g netlify-cli && netlify dev`. A plain static server can't run `/api`, so the assistant falls back to offline demo mode there.

## Alternative: Vercel + Render

**Front end → Vercel**

1. Push this repo to GitHub.
2. Vercel → *Add New Project* → import the repo → set **Root Directory** to `frontend`, Framework preset **Other**, no build command.
3. Deploy. Every push redeploys.

**Backend → Render**

1. Render → *New → Blueprint* → select the repo (it reads `render.yaml`).
2. Set the secret env vars: `LLM_API_KEY` and `ALLOWED_ORIGINS` (your Vercel URL, e.g. `https://spandan.vercel.app`).
3. After it's live, check `https://<service>.onrender.com/api/health`.
4. Put that URL in `frontend/js/config.js` → `apiBase`, commit, and Vercel redeploys.

Docker alternative: `docker build -f backend/Dockerfile -t spandan-ai . && docker run -p 8000:8000 --env-file backend/.env spandan-ai`

Free Render instances sleep when idle, so the first request can take 30–60 s. If the backend doesn't respond, the front end falls back to offline demo answers.

## Sound and the Neural Lab

* **Soundtrack:** the "Sound" button in the nav starts an original ambient score, synthesised live with the Web Audio API. It has a chord pad, sub bass, a pentatonic arpeggiator, convolution reverb and soft UI cues. Browsers only allow audio after a click, so it is off until the visitor turns it on. The hero sculpture pulses with the music, and clicking the hero sends a shockwave across it.
* **Neural Lab:** three real algorithms with no libraries:
  * a neural network trained with backpropagation and Adam, with a live decision boundary, adjustable architecture and polynomial features
  * k-means with k-means++ seeding, Lloyd iterations, Voronoi regions and an automatic elbow estimate
  * a semantic map of the projects, using TF-IDF embeddings, kernel PCA and cosine-similarity search
  Each demo only runs while it is on screen.

## Editing content

Everything visible on the site comes from **`frontend/data/portfolio.json`**: projects (set `featured: true` for the main showcase), pipeline diagrams, skills, experience, achievements, lab entries and assistant FAQs. The backend reads the same file, so the assistant updates with it.

* Add a lab experiment: append an object to `lab`.
* Add a project: append to `projects`, using `pipeline` stages and optional `loops` / `branches` / `breaks` for the diagram.
* **LinkedIn:** `meta.linkedin` is empty because no LinkedIn URL was supplied. Paste the URL there and the link appears in the Contact section.
* **Resume:** replace `frontend/assets/Spandan_Bhoi_Resume.pdf`.

## Content sources and verification

Project descriptions come from each repository's README (read 26 Nov 2026) and the supplied resumes. The site shows metrics only where a source states them:

* 93.8% F1 and 35% latency reduction: internship work, from the resume.
* NyayaMate 41/45 checks and FrameFlow 60 passed / 1 skipped: from the repository READMEs.

Live demo links appear only where a deployment was confirmed:

* DocuSense AI landing page (repo homepage)
* UXLens dashboard (README)

The GitHub explorer only ever shows numbers returned by the GitHub API.

## Accessibility and performance

* Semantic landmarks and a skip link.
* Full keyboard support: Ctrl/⌘ + K palette, arrow keys in the palette and lab, focus trap and Esc in dialogs.
* Visible focus rings and 44 px touch targets.
* `prefers-reduced-motion` removes the intro, smooth scroll, cursor and parallax, and slows the 3D scene.
* WebGL scenes pause off-screen and in background tabs, with a Canvas 2D fallback where WebGL isn't available.
* Tested at 1440, 820 and 390 px wide with no horizontal overflow.

  
