from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class StudentProjectCreate(BaseModel):
    name: str = Field(min_length=3, max_length=160)
    context: str = Field(min_length=10, max_length=4000)


class StudentAnalysisConfig(BaseModel):
    corrections: list[str] = Field(default_factory=list)
    filter_type: str | None = None
    filter_cutoff_stations: int | None = None
    survey_date: datetime | None = None


class StudentAuroraRequest(BaseModel):
    project_id: str
    task_id: str
    question: str
    history: list[dict] = Field(default_factory=list)
    ui_context: dict = Field(default_factory=dict)


class StudentPdfRequest(BaseModel):
    sections: list[str] = Field(default_factory=lambda: ["QA summary"])
