# GAIA Student Status

Last updated: `2026-04-06` (student UI redeployed, custom domain live)

## Current State

- GAIA Student exists as a separate product under `student/`.
- The main GAIA app was not modified to create the student version.
- The student product has its own backend entrypoint, frontend shell,
  student-only API namespace, and dedicated container path.
- GAIA Student is now deployed as its own Cloud Run service:
  - `https://gaia-magnetics-student-348555315681.us-central1.run.app`
- Cloud Run custom domain is live:
  - `https://studentmag.terracode-analytics.live`
- Student workflow now follows the main GAIA shell more closely:
  - sign in
  - sign up
  - open projects hub
  - create project
  - create task
  - upload single-line or multi-line CSV files
  - map key columns
  - choose reduced analysis controls
  - preview setup on Google Maps
  - run processing
  - review simplified results
  - ask Aurora questions
  - generate a PDF report

## What Is Implemented

### Backend

- `student/backend/main.py`
  - Separate FastAPI app for GAIA Student.
  - Serves:
    - `/`
    - `/login`
    - `/static/...`
    - `/student`
    - `/student/login`
    - `/student/static/...`
  - Includes public health routes and startup checks for Firebase / AI service.
- `student/backend/routes.py`
  - Student-only API routes under `/student/api`.
  - Reuses core GAIA services for:
    - auth
    - project creation
    - task creation
    - analysis config save
    - processing runs
    - results retrieval
    - Aurora chat
    - PDF export
    - Google Maps API key retrieval
- Student projects are distinguished by a context prefix:
  - `[GAIA_STUDENT]`
- Student tasks are tagged with:
  - `metadata.product_variant = "student"`

### Frontend

- `student/frontend/login.html`
  - Student login page styled to match the main GAIA design language.
  - Supports both sign-in and sign-up with email/password.
- `student/frontend/index.html`
  - Student shell now mirrors the main GAIA app more closely.
  - Includes home, projects hub, project overview, two-step setup, analysis,
    preview, processing, and results.
- `student/frontend/js/auth.js`
  - Student Firebase auth helpers.
- `student/frontend/js/api.js`
  - Student API client targeting `/student/api/...`.
- `student/frontend/js/app.js`
  - Student workflow logic.
  - Includes preview-step Google Maps preview using the student maps endpoint.
- `student/frontend/favicon.png`
- `student/frontend/logo-dark.png`

### Deployment

- `Dockerfile.student`
  - Dedicated student container entrypoint.
  - Launches `student.backend.main:app`.

## Student Product Rules Currently Enforced

- Separate folder and separate app shell.
- Supports both:
  - single-line CSV uploads
  - multi-line CSV uploads
- Uses project/task terminology and flow like the main app.
- Keeps Aurora in scope for:
  - student chat assistance
  - PDF report generation
- Excludes expert-only UI for:
  - interpolation
  - enhancement products
  - anomaly highlighting
  - prediction modelling
  - advanced export choices

## Reused Core GAIA Logic

- `backend.auth.verify_token`
- `backend.services.task_service.TaskService`
- `backend.services.analysis_service.AnalysisService`
- `backend.services.processing_service.ProcessingService`
- `backend.services.export_service.ExportService`
- `backend.services.ai_service.AIService`
- `backend.services.container`

## Verification Completed

- `student/backend/main.py` compiles
- `student/backend/routes.py` compiles
- `student/backend/models.py` compiles
- student frontend JS syntax check passed
- student service now has standalone root routes for separate deployment
- student container file added for separate Cloud Run deployment
- student image built and pushed successfully
- separate Cloud Run service deployed successfully
- deployed root responds with HTTP `200`
- deployed login page responds with HTTP `200`
- custom domain responds with HTTP `200`
- latest student Cloud Run revision deployed:
  - `gaia-magnetics-student-00004-swh`
- student login now includes sign-up flow
- student UI now includes:
  - projects hub
  - project overview
  - task creation flow
  - preview step naming aligned with main app

## DNS / Custom Domain State

- Active custom domain:
  - `https://studentmag.terracode-analytics.live`
- Service URL:
  - `https://gaia-magnetics-student-348555315681.us-central1.run.app`

## Not Yet Verified

- Browser end-to-end run of the student frontend
- Student sign-in flow in the browser
- Student sign-up flow in the browser
- Real upload through the student UI
- Real preview-map run in the browser
- Real processing run launched from the student UI
- Real Aurora response from the student UI
- Real PDF export from the student UI

## Main Files

- [README.md](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/README.md)
- [main.py](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/backend/main.py)
- [routes.py](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/backend/routes.py)
- [models.py](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/backend/models.py)
- [index.html](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/frontend/index.html)
- [login.html](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/frontend/login.html)
- [app.js](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/student/frontend/js/app.js)
- [Dockerfile.student](/c:/Users/Tolu/Documents/Terra%20Analytics/Magnetics%20Main/2/magnetics%20(main)/gaia-magnetics/Dockerfile.student)

## Immediate Next Steps

1. Test sign-in and confirm post-auth redirect works end to end on:
   - `https://studentmag.terracode-analytics.live`
2. Test sign-up and confirm new student accounts land in the workspace.
3. Run a real student upload:
   - single-line CSV
   - multi-line CSV
4. Confirm project hub, project overview, and task setup behave correctly.
5. Confirm analysis screen toggles behave correctly.
6. Confirm preview map loads and the run button triggers processing.
7. Confirm results render: metrics, profile chart, QA warnings.
8. Confirm Aurora chat answers from the student results screen.
9. Confirm PDF export returns a downloadable artifact.
10. Add `studentmag.terracode-analytics.live` to Firebase Authentication
    authorized domains as good hygiene.
