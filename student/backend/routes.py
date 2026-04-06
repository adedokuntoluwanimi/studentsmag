from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile

from backend.models import AnalysisConfig, ColumnMapping, ExportRequest, ProjectCreate, TaskCreatePayload
from backend.models.common import DataState, Platform, ProcessingMode
from backend.services.container import (
    get_ai_service,
    get_analysis_service,
    get_export_service,
    get_jobs_backend,
    get_maps_service,
    get_processing_service,
    get_project_service,
    get_storage_backend,
    get_task_service,
)
from student.backend.models import StudentAnalysisConfig, StudentAuroraRequest, StudentPdfRequest, StudentProjectCreate

router = APIRouter(prefix="/student/api", tags=["student"])

_STUDENT_MARKER = "[GAIA_STUDENT]"


@router.get("/maps/key")
def get_student_maps_key(service=Depends(get_maps_service)) -> dict:
    return service.get_api_key()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _tag_context(context: str) -> str:
    return f"{_STUDENT_MARKER}\n{(context or '').strip()}"


def _is_student_project(project: dict | None) -> bool:
    return bool(project and str(project.get("context") or "").startswith(_STUDENT_MARKER))


def _student_project_view(project: dict) -> dict:
    clone = dict(project)
    context = str(clone.get("context") or "")
    if context.startswith(_STUDENT_MARKER):
        clone["context"] = context[len(_STUDENT_MARKER):].lstrip()
    return clone


def _student_task_view(task: dict) -> dict:
    clone = dict(task)
    metadata = dict(clone.get("metadata") or {})
    metadata.pop("product_variant", None)
    clone["metadata"] = metadata
    return clone


def _ensure_student_project(project_id: str, service) -> dict:
    project = service.get_project(project_id)
    if not _is_student_project(project):
        raise HTTPException(status_code=404, detail="Student study not found.")
    return project


@router.get("/projects")
def list_student_projects(service=Depends(get_project_service)) -> list[dict]:
    projects = service.list_projects()
    student_projects = [_student_project_view(project) for project in projects if _is_student_project(project)]
    return sorted(student_projects, key=lambda item: item.get("updated_at", ""), reverse=True)


@router.post("/projects")
def create_student_project(payload: StudentProjectCreate, service=Depends(get_project_service)) -> dict:
    project = service.create_project(ProjectCreate(name=payload.name.strip(), context=_tag_context(payload.context)))
    return _student_project_view(project)


@router.get("/projects/{project_id}/tasks")
def list_student_tasks(project_id: str, project_service=Depends(get_project_service), task_service=Depends(get_task_service)) -> list[dict]:
    _ensure_student_project(project_id, project_service)
    tasks = task_service.list_tasks(project_id)
    student_tasks = [
        _student_task_view(task)
        for task in tasks
        if (task.get("metadata") or {}).get("product_variant") == "student"
    ]
    return sorted(student_tasks, key=lambda item: item.get("updated_at", ""), reverse=True)


@router.post("/projects/{project_id}/tasks")
async def create_student_task(
    project_id: str,
    name: str = Form(...),
    description: str = Form(...),
    data_state: str = Form(...),
    processing_mode: str = Form(...),
    column_mapping: str = Form(...),
    survey_files: list[UploadFile] = File(...),
    project_service=Depends(get_project_service),
    task_service=Depends(get_task_service),
) -> dict:
    _ensure_student_project(project_id, project_service)
    try:
        mapping = ColumnMapping(**json.loads(column_mapping))
        payload = TaskCreatePayload(
            name=name.strip(),
            description=description.strip(),
            platform=Platform.ground,
            data_state=DataState(data_state),
            processing_mode=ProcessingMode(processing_mode),
            predicted_traverses=[],
            corrected_corrections=[],
            column_mapping=mapping,
            metadata={"product_variant": "student"},
        )
        survey_payloads = [
            (upload.filename, upload.content_type or "text/csv", await upload.read())
            for upload in survey_files
            if upload and upload.filename
        ]
        task = task_service.create_task(project_id=project_id, payload=payload, survey_files=survey_payloads)
        return _student_task_view(task)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/projects/{project_id}/tasks/{task_id}")
def get_student_task(project_id: str, task_id: str, project_service=Depends(get_project_service), task_service=Depends(get_task_service)) -> dict:
    _ensure_student_project(project_id, project_service)
    task = task_service.get_task(task_id)
    if not task or task.get("project_id") != project_id or (task.get("metadata") or {}).get("product_variant") != "student":
        raise HTTPException(status_code=404, detail="Student task not found.")
    return _student_task_view(task)


@router.put("/projects/{project_id}/tasks/{task_id}/analysis")
def save_student_analysis(
    project_id: str,
    task_id: str,
    payload: StudentAnalysisConfig,
    project_service=Depends(get_project_service),
    task_service=Depends(get_task_service),
    analysis_service=Depends(get_analysis_service),
) -> dict:
    _ensure_student_project(project_id, project_service)
    task = task_service.get_task(task_id)
    if not task or task.get("project_id") != project_id or (task.get("metadata") or {}).get("product_variant") != "student":
        raise HTTPException(status_code=404, detail="Student task not found.")
    config = AnalysisConfig(
        corrections=payload.corrections,
        filter_type=payload.filter_type,
        model="ml",
        add_ons=[],
        run_prediction=False,
        survey_date=payload.survey_date,
        regional_residual_enabled=False,
        output_regional_residual_visuals=False,
    )
    analysis_service.save_analysis(task_id, config)
    update_fields = {
        "analysis_config": config.model_dump(mode="json"),
        "updated_at": _now(),
    }
    if payload.filter_cutoff_stations:
        update_fields["analysis_config"]["filter_cutoff_stations"] = int(payload.filter_cutoff_stations)
    updated = analysis_service._store.update_task(task_id, update_fields)
    return _student_task_view(updated)


@router.post("/processing/tasks/{task_id}/runs")
def start_student_processing(
    task_id: str,
    background_tasks: BackgroundTasks,
    processing_service=Depends(get_processing_service),
    task_service=Depends(get_task_service),
    jobs=Depends(get_jobs_backend),
) -> dict:
    task = task_service.get_task(task_id)
    if not task or (task.get("metadata") or {}).get("product_variant") != "student":
        raise HTTPException(status_code=404, detail="Student task not found.")
    try:
        run = processing_service.start_run(task_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    try:
        jobs.run_processing_job({"GAIA_RUN_ID": run["id"]})
    except Exception:
        background_tasks.add_task(processing_service.execute_run, run["id"])
    return run


@router.get("/processing/runs/{run_id}")
def get_student_processing_run(run_id: str, service=Depends(get_processing_service)) -> dict:
    run = service.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Processing run not found.")
    return run


@router.get("/projects/{project_id}/tasks/{task_id}/results")
def get_student_results(
    project_id: str,
    task_id: str,
    project_service=Depends(get_project_service),
    task_service=Depends(get_task_service),
    storage=Depends(get_storage_backend),
) -> dict:
    _ensure_student_project(project_id, project_service)
    task = task_service.get_task(task_id)
    if not task or task.get("project_id") != project_id or (task.get("metadata") or {}).get("product_variant") != "student":
        raise HTTPException(status_code=404, detail="Student task not found.")
    artifacts = (task.get("results") or {}).get("artifacts") or []
    results_artifact = next((item for item in artifacts if item.get("file_name") == "results.json"), None)
    if not results_artifact:
        raise HTTPException(status_code=404, detail="Results are not available yet.")
    raw_bytes = storage.download_bytes(results_artifact["bucket"], results_artifact["object_name"])
    return json.loads(raw_bytes)


@router.post("/ai/respond")
def ask_student_aurora(payload: StudentAuroraRequest, task_service=Depends(get_task_service), service=Depends(get_ai_service)) -> dict:
    task = task_service.get_task(payload.task_id)
    if not task or (task.get("metadata") or {}).get("product_variant") != "student":
        raise HTTPException(status_code=404, detail="Student task not found.")
    response = service.generate_response(
        payload.project_id,
        payload.task_id,
        location="student",
        question=payload.question,
        history=payload.history or [],
        ui_context=payload.ui_context or {},
    )
    return response.model_dump(mode="json")


@router.post("/exports/tasks/{task_id}/pdf")
def create_student_pdf(
    task_id: str,
    payload: StudentPdfRequest,
    task_service=Depends(get_task_service),
    service=Depends(get_export_service),
) -> dict:
    task = task_service.get_task(task_id)
    if not task or (task.get("metadata") or {}).get("product_variant") != "student":
        raise HTTPException(status_code=404, detail="Student task not found.")
    export_request = ExportRequest(
        formats=["pdf"],
        aurora_sections=payload.sections or ["QA summary"],
        export_options={
            "include_corrected_field": True,
            "selected_output_slugs": ["corrected_field"],
        },
    )
    return service.create_export(task_id, export_request)
