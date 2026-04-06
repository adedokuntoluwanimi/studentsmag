# GAIA Student

This folder contains a completely separate GAIA Student product built inside the
existing repository without modifying the main GAIA app.

Note: this student product still reuses shared GAIA backend services from the
main codebase. A repo containing only `student/` is therefore a source snapshot
of the student app, not yet a fully standalone extraction.

## Audit

### Reuse directly

- `backend.auth.verify_token`
- `backend.services.container`
- `backend.services.task_service.TaskService`
- `backend.services.analysis_service.AnalysisService`
- `backend.services.processing_service.ProcessingService`
- `backend.services.export_service.ExportService`
- `backend.services.ai_service.AIService`

### Hidden or removed in the student product

- Prediction modelling UI
- Interpolation and expert model selection
- RTP and advanced enhancement products
- Analytic signal, FVD, SVD, THG, tilt, anomaly highlighting, and other
  expert-only derivative outputs
- Basemap upload
- Sparse scenario and predicted traverses
- Advanced export format choices
- Preview, Visualisation, and Export expert screens

### Student-friendly architecture

- Separate folder: `student/`
- Separate backend app: `student/backend/main.py`
- Separate frontend shell: `student/frontend/`
- Student-only API namespace: `/student/api/...`
- Student-only pages:
  - `/student`
  - `/student/login`
- Student projects are tagged with a context prefix so the student app can list
  only its own studies without changing the main GAIA collections.
- Student tasks are tagged with `metadata.product_variant = "student"`.

## Product flow

1. Sign in
2. Create a student study
3. Upload one CSV or multiple CSV files
4. Map core columns
5. Choose simple corrections
6. Run processing
7. Review a simplified results screen
8. Ask Aurora questions
9. Generate a PDF report with Aurora

## Student defaults

- Platform fixed to `ground`
- Model hidden and forced to `ml`
- `run_prediction = false`
- `add_ons = []`
- Only simple corrections are exposed:
  - Diurnal correction
  - IGRF removal
  - Filtering

## Separate Cloud Run deployment

GAIA Student can now be deployed as its own Cloud Run service.

### Dedicated student container

- Container file:
  - `Dockerfile.student`
- ASGI entrypoint:
  - `student.backend.main:app`

### Student service routes

When deployed separately, the student service supports:

- `/`
- `/login`
- `/static/...`

Compatibility routes are also still available:

- `/student`
- `/student/login`
- `/student/static/...`
- `/student/api/...`

### Recommended launch command inside the container

```text
uvicorn student.backend.main:app --host 0.0.0.0 --port 8080
```
