# GAIA Student Handoff

You are taking over work on the separate GAIA Student product.

Read these first:

1. `c:\Users\Tolu\Documents\Terra Analytics\Magnetics Main\2\magnetics (main)\gaia-magnetics\student\STATUS.md`
2. `c:\Users\Tolu\Documents\Terra Analytics\Magnetics Main\2\magnetics (main)\gaia-magnetics\student\CONTEXT.md`
3. `c:\Users\Tolu\Documents\Terra Analytics\Magnetics Main\2\magnetics (main)\gaia-magnetics\student\README.md`

## What Was Built

GAIA Student was created as a new separate folder under:

- `student/`

It does not replace the main GAIA app and does not refactor the main workflow.

The student version currently includes:

- separate backend app
- separate container path for Cloud Run deployment
- separate frontend redesigned to match the main GAIA app visual identity
- student-only API namespace
- student login page with sign-in and sign-up
- projects hub
- project overview screen
- project and task creation flow on a dedicated setup screen
- single-line and multi-line CSV upload support
- styled column mapping
- styled radio groups and checkbox correction toggles
- preview page with Google Maps station preview
- processing run start and polling
- simplified results screen with metrics, profile chart, and QA warning list
- Aurora student chat panel
- Aurora PDF export trigger
- dark mode toggle

## Files Added

### Backend

- `student/backend/main.py`
- `student/backend/routes.py`
- `student/backend/models.py`

### Frontend

- `student/frontend/index.html`
- `student/frontend/login.html`
- `student/frontend/js/auth.js`
- `student/frontend/js/api.js`
- `student/frontend/js/app.js`
- `student/frontend/favicon.png`
- `student/frontend/logo-dark.png`

### Deployment

- `Dockerfile.student`

### Documentation

- `student/README.md`
- `student/STATUS.md`
- `student/CONTEXT.md`
- `student/HANDOFF.md`

## Key Design Decisions

### 1. Keep it fully separate

The student version lives in its own folder with its own app shell, routes,
frontend, and container path. The main GAIA app is not modified to host it.

### 2. Reuse core services, not the expert UI

The student product reuses real backend services for auth, task creation,
processing, Aurora, and export, but keeps a reduced student analysis scope.

### 3. Filter student data explicitly

Student records are tagged with:

- project context prefixed with `[GAIA_STUDENT]`
- task metadata `product_variant = "student"`

The student routes only list and operate on records marked that way.

### 4. Separate Cloud Run service is now the target

The student service is now prepared to run as its own Cloud Run service via:

- `Dockerfile.student`
- `uvicorn student.backend.main:app --host 0.0.0.0 --port 8080`

The student app supports standalone routes:

- `/`
- `/login`
- `/static/...`

Compatibility routes are still preserved:

- `/student`
- `/student/login`
- `/student/static/...`
- `/student/api/...`

## Current Working Assumptions

- The student app will be deployed as its own Cloud Run service.
- Existing Firebase auth setup remains valid for the student frontend.
- Existing processing outputs remain compatible with the student results view.
- Student export stays limited to PDF from the UI for now.
- The student frontend intentionally keeps calling `/student/api/...` even on a
  separate service.

## Verification Done

- Python compilation check passed for:
  - `student/backend/main.py`
  - `student/backend/routes.py`
  - `student/backend/models.py`
- Frontend redesign completed
- Student project/task shell now follows the main app more closely:
  - home
  - projects hub
  - project overview
  - setup
  - analysis
  - preview
  - processing
  - results
- Separate student container file added:
  - `Dockerfile.student`
- Student backend root routes added for standalone deployment:
  - `/`
  - `/login`
  - `/static/...`
- Student image built and pushed successfully
- Student Cloud Run service deployed successfully:
  - `https://gaia-magnetics-student-348555315681.us-central1.run.app`
- Live HTTP checks passed:
  - `/` -> `200`
  - `/login` -> `200`
- Student custom domain is live:
  - `studentmag.terracode-analytics.live`
- Custom domain HTTP check passed:
  - `/` -> `200`
- Student login page now supports email sign-up
- Latest deployed revision:
  - `gaia-magnetics-student-00004-swh`

## Verification Still Needed

1. Test sign-in and post-auth redirect in a browser on:
   - `https://studentmag.terracode-analytics.live`
2. Test sign-up and confirm new users can enter the student workspace.
3. Upload a single-line CSV and confirm:
   - file upload works
   - column mapping appears
   - project/task save works
   - preview map loads station points
   - processing starts and polls correctly
   - results display metrics, chart, and warnings
4. Upload multiple CSV files in multi-line mode and confirm the same flow.
5. Test Aurora chat from the student results screen.
6. Test PDF export and confirm a downloadable artifact is returned.
7. Add `studentmag.terracode-analytics.live` to Firebase Authentication
   authorized domains as good hygiene.

## Likely Next Work Items

1. Browser QA pass to catch any routing or layout issues.
2. Confirm the project/task flow feels close enough to the main app in real use.
3. Improve student-specific copy if the current wording feels too technical.
4. Remove any remaining legacy student-only naming in internal IDs if desired.

## Notes For The Next Agent

- Do not merge the student UI back into the main GAIA app unless explicitly requested.
- Keep the student workflow simpler when in doubt.
- Preserve Aurora in the student product for explanation and report generation.
- Avoid reintroducing expert-only controls into the student UI.
- The student shell should continue to mirror the main app closely; the main
  intended difference is the reduced analysis scope, not a different overall
  navigation model.
