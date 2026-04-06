import {getIdToken, signOutUser} from "./auth.js";

async function parseResponse(response) {
  if (response.status === 401) {
    await signOutUser();
    window.location.replace("/student/login");
    throw new Error("Session expired.");
  }
  if (response.ok) {
    const contentType = response.headers.get("content-type") || "";
    return contentType.includes("application/json") ? response.json() : response.text();
  }
  let detail = `Request failed with status ${response.status}`;
  try {
    const payload = await response.json();
    detail = payload.detail || detail;
  } catch {
    detail = (await response.text()) || detail;
  }
  throw new Error(detail);
}

async function request(path, options = {}) {
  const token = await getIdToken();
  const headers = {...(options.headers || {})};
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, {...options, headers});
  return parseResponse(response);
}

export function listProjects() {
  return request("/student/api/projects");
}

export function createProject(payload) {
  return request("/student/api/projects", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(payload),
  });
}

export function listTasks(projectId) {
  return request(`/student/api/projects/${projectId}/tasks`);
}

export function createTask(projectId, formData) {
  return request(`/student/api/projects/${projectId}/tasks`, {
    method: "POST",
    body: formData,
  });
}

export function fetchTask(projectId, taskId) {
  return request(`/student/api/projects/${projectId}/tasks/${taskId}`);
}

export function saveAnalysis(projectId, taskId, payload) {
  return request(`/student/api/projects/${projectId}/tasks/${taskId}/analysis`, {
    method: "PUT",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(payload),
  });
}

export function startProcessing(taskId) {
  return request(`/student/api/processing/tasks/${taskId}/runs`, {method: "POST"});
}

export function fetchRun(runId) {
  return request(`/student/api/processing/runs/${runId}`);
}

export function fetchResults(projectId, taskId) {
  return request(`/student/api/projects/${projectId}/tasks/${taskId}/results`);
}

export function askAurora(payload) {
  return request("/student/api/ai/respond", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(payload),
  });
}

export function generatePdf(taskId, payload = {sections: ["QA summary"]}) {
  return request(`/student/api/exports/tasks/${taskId}/pdf`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(payload),
  });
}

export function fetchMapsKey() {
  return request("/student/api/maps/key");
}
