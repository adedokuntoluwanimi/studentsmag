# GAIA Student Context

Last updated: `2026-04-06` (student UI redeployed, custom domain live)

## Purpose

This file captures the working context for the separate GAIA Student product
inside the `gaia-magnetics` repository.

GAIA Student is intended to be a simplified, student-friendly derivative of the
existing GAIA app. It stays separate from the expert-facing GAIA workflow while
reusing the real backend processing and AI systems.

## Location

- Student root:
  `c:\Users\Tolu\Documents\Terra Analytics\Magnetics Main\2\magnetics (main)\gaia-magnetics\student`
- Backend:
  `c:\Users\Tolu\Documents\Terra Analytics\Magnetics Main\2\magnetics (main)\gaia-magnetics\student\backend`
- Frontend:
  `c:\Users\Tolu\Documents\Terra Analytics\Magnetics Main\2\magnetics (main)\gaia-magnetics\student\frontend`

## Product Intent

GAIA Student should:

- be simpler than the main GAIA app
- be easier to explain in a classroom or training setting
- still use the real processing and Aurora systems
- avoid expert-only UI and analysis clutter

The student product currently focuses on:

- project creation
- task creation
- CSV upload
- simple column mapping
- reduced analysis controls
- preview on Google Maps
- processing
- simplified result review
- Aurora chat
- Aurora PDF export

## Important Separation Rule

The main GAIA app should not be reworked just to support the student version.

The student version lives in its own folder and has:

- its own backend entrypoint
- its own frontend shell
- its own API namespace
- its own deployable container path

Reuse of core GAIA services is done through imports, not through replacing or
rewriting the main app flow.

## Current Architecture

### Student backend

- `student/backend/main.py`
  - standalone FastAPI app
  - supports standalone student root routes:
    - `/`
    - `/login`
    - `/static/...`
  - still supports compatibility routes:
    - `/student`
    - `/student/login`
    - `/student/static/...`
- `student/backend/routes.py`
  - student-only endpoints under `/student/api`
- `student/backend/models.py`
  - student request models
- `Dockerfile.student`
  - dedicated container file for a separate GAIA Student Cloud Run service

### Live deployment

- Cloud Run service:
  - `gaia-magnetics-student`
- Region:
  - `us-central1`
- Live URL:
  - `https://gaia-magnetics-student-348555315681.us-central1.run.app`
- Live custom domain:
  - `https://studentmag.terracode-analytics.live`
- Latest deployed revision:
  - `gaia-magnetics-student-00004-swh`

### Student frontend

- `student/frontend/login.html`
  - redesigned to match the main GAIA design system
  - supports:
    - sign in with email/password
    - sign up with email/password
    - Google sign-in
- `student/frontend/index.html`
  - main-app-style student shell with:
    - home
    - projects hub
    - project overview
    - two-step setup
    - analysis
    - preview
    - processing
    - results
- `student/frontend/js/auth.js`
- `student/frontend/js/api.js`
- `student/frontend/js/app.js`
  - updated for project/task flow and preview handling
- `student/frontend/favicon.png`
- `student/frontend/logo-dark.png`

### Frontend design system

Both `login.html` and `index.html` use the same CSS token system as the main
GAIA app:

- CSS custom properties: `--g500`, `--bg`, `--text`, `--border2`, `--r`, `--rl`
- Light and dark mode via `[data-theme="dark"]` on `<html>`; dark is default
- Fonts: Roboto (headings/logo), Manrope (body), JetBrains Mono (mono)
- Shared-style components:
  - `.topnav`
  - `.nlnk`
  - `.logo-g/.logo-sep/.logo-tag`
  - `.sidebar`
  - `.sbi`
  - `.screen`
  - `.shdr`
  - `.btn-g/.btn-out/.btn-ghost`
  - `.card`
  - `.fi/.ftxt/.fsel/.fl`
  - `.radio-group/.radio-opt`
  - `.chk/.chk-box`
  - `.badge`
  - `.a-panel`
  - `.chat-ai/.chat-user`

### Screen layout

```
#shell
  .topnav
  #flash
  .body
    .sidebar
      project list
      current task summary
    .main
      #screen-home
      #screen-projects
      #screen-project
      #screen-setup
        #setupProjectPane
        #studyForm
      #analysisPanel
      #reviewPanel
      #processingPanel
      #resultsPanel
```

The student shell now follows the same overall rhythm as the main app:

- Home
- Projects
- Project overview
- Project/task setup
- Analysis
- Preview
- Processing
- Results

The main intentional reduction is inside the analysis stage, where the student
UI exposes fewer controls than the expert app.

### app.js integration notes

- `showPanel(name)` manages:
  - `home`
  - `projects`
  - `project`
  - `setup`
  - `analysis`
  - `preview`
  - `processing`
  - `results`
- `window._showPanel` is exposed for inline navigation hooks in the HTML
- `renderRecentStudies()` fills the sidebar project list
- `renderProjectsHub()` fills the projects hub cards
- `renderProjectOverview()` fills the task grid for the selected project
- `beginStudentProjectFlow()` starts a new project + task flow
- `beginStudentTaskFlow()` adds a new task to the currently selected project
- `setSetupStep("project" | "task")` controls the two-step setup layout
- `renderReviewMap()` loads Google Maps for the preview screen
- `appendChat()` uses `.chat-user` / `.chat-ai`
- `renderChart()` builds a simpler profile SVG chart for student results

## What Is Reused From Main GAIA

- Firebase auth verification
- Firestore and storage service wiring
- task creation and dataset normalization
- processing pipeline
- Aurora chat generation
- Aurora export generation

This means the student product still benefits from:

- real data ingestion
- real processing
- real QA metadata
- real export generation

## What Is Hidden In GAIA Student

- prediction modelling controls
- interpolation controls
- expert visualisation flow
- advanced enhancement products
- anomaly highlighting workflows
- advanced export format selection
- sparse scenario / predicted traverse setup
- basemap workflow

## Student Defaults

- platform fixed to `ground`
- model forced to `ml`
- `run_prediction = false`
- `add_ons = []`
- PDF export only from the student UI

## Data Handling Notes

- Single-line uploads are supported.
- Multi-line uploads are supported.
- Upload format currently expects CSV files from the student UI.
- Existing backend normalization still supports the underlying task logic and
  data validation path.
- Student tasks are tagged with:
  - `metadata.product_variant = "student"`
- Student projects are identified using a prefixed project context:
  - `[GAIA_STUDENT]`

## Student Analysis Scope

The student UI currently exposes only these simple correction choices:

- Diurnal correction
  - implied when the uploaded data is marked as raw
- IGRF removal
- Filtering

The student UI intentionally does not expose:

- RTP
- FVD
- SVD
- THG
- tilt derivative
- analytic signal
- regional residual controls
- modelling options

## Result View Shape

The student result screen currently shows:

- simple summary metrics
- a profile-style line chart from processed points
- QA warning list
- Aurora student chat
- PDF export button

This result view is intentionally simpler than the full GAIA
processing, visualisation, and export sequence, even though the shell now
tracks the same overall project/task workflow more closely.

## Current Risks / Assumptions

- Student project filtering depends on the context prefix remaining intact.
- Student task filtering depends on `metadata.product_variant`.
- The student frontend assumes the existing processing results provide `points`
  and, where available, `along_line_m`.
- The chart is profile-oriented and simpler than the full GAIA visualisation
  flow.
- Browser QA has not yet confirmed the full end-to-end student workflow after
  the latest redesign.
- The student frontend still calls `/student/api/...`; this is acceptable on a
  separate Cloud Run service and keeps the product namespace explicit.
- The custom domain is live, but Firebase authorized domains should still
  include `studentmag.terracode-analytics.live`.
- The `logo-dark.png` asset is still present on disk but no longer referenced
  in the redesigned HTML. It can be removed if not needed.
