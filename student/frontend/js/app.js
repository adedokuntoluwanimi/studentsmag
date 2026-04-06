import {askAurora, createProject, createTask, fetchMapsKey, fetchResults, fetchRun, fetchTask, generatePdf, listProjects, listTasks, saveAnalysis, startProcessing} from "./api.js";
import {signOutUser, waitForAuth} from "./auth.js";

const state = {
  user: null,
  projects: [],
  taskIndex: new Map(),
  projectTasks: new Map(),
  project: null,
  task: null,
  run: null,
  results: null,
  history: [],
  selectedLine: "",
  currentPanel: "home",
  setupMode: "new-project",
  pendingProject: null,
  previewPoints: [],
  selectedFiles: [],
  mapsApiKey: "",
};

const els = {};

window.addEventListener("DOMContentLoaded", async () => {
  cacheEls();
  wireUi();
  const user = await waitForAuth();
  if (!user) {
    window.location.replace("/student/login");
    return;
  }
  state.user = user;
  els.userName.textContent = user.displayName || user.email || "Student";
  await loadDashboard();
  updateWorkflowUi();
});

function cacheEls() {
  [
    "userName", "flash", "recentStudies", "studyForm", "studyName", "studyContext", "taskName", "taskDescription",
    "modeSingle", "modeMulti", "dataRaw", "dataCorrected", "coordWgs84", "coordUtm",
    "utmZoneRow", "utmZone", "utmHemisphere", "fileInput", "fileList", "mappingPanel",
    "latSelect", "lonSelect", "magSelect", "hourSelect", "minuteSelect", "secondSelect",
    "studentStudySummary", "analysisPanel", "igrfToggle", "igrfDateRow", "igrfDate",
    "filterToggle", "filterControls", "filterType", "filterCutoff", "processingPanel",
    "runButton", "runStatus", "resultsPanel", "resultsSummary", "lineSelect", "chart",
    "warnings", "auroraBody", "auroraInput", "auroraSend", "pdfButton", "pdfStatus",
    "reviewPanel", "reviewButton", "backToAnalysisButton", "reviewMap", "reviewSummaryList",
    "reviewChecksList", "currentStepChip", "projectsListHost", "projectsListCount",
    "projTitle", "projSub", "projContext", "projTaskCount", "projTaskList",
    "setupProjectPane", "setupToTaskBtn", "setupBackBtn", "setupStepProject", "setupStepTask",
    "existingProjectNote",
  ].forEach((id) => { els[id] = document.getElementById(id); });
}

function wireUi() {
  document.getElementById("signOutBtn")?.addEventListener("click", async () => {
    await signOutUser();
    window.location.replace("/student/login");
  });
  els.setupToTaskBtn?.addEventListener("click", handleSetupProjectNext);
  els.setupBackBtn?.addEventListener("click", () => setSetupStep("project"));
  els.studyForm?.addEventListener("submit", handleStudyCreate);
  els.fileInput?.addEventListener("change", handleFiles);
  ["latSelect", "lonSelect", "magSelect", "utmHemisphere"].forEach((id) => {
    els[id]?.addEventListener("change", rebuildPreviewPointsFromFiles);
  });
  ["utmZone"].forEach((id) => {
    els[id]?.addEventListener("input", rebuildPreviewPointsFromFiles);
  });
  [els.coordWgs84, els.coordUtm].forEach((el) => el?.addEventListener("change", rebuildPreviewPointsFromFiles));
  els.igrfToggle?.addEventListener("change", () => {
    els.igrfDateRow.style.display = els.igrfToggle.checked ? "grid" : "none";
  });
  els.filterToggle?.addEventListener("change", () => {
    els.filterControls.style.display = els.filterToggle.checked ? "grid" : "none";
  });
  els.reviewButton?.addEventListener("click", handleReviewOpen);
  els.backToAnalysisButton?.addEventListener("click", () => showPanel("analysis"));
  els.runButton?.addEventListener("click", handleProcessingRun);
  els.lineSelect?.addEventListener("change", () => {
    state.selectedLine = els.lineSelect.value;
    renderResults();
  });
  els.auroraSend?.addEventListener("click", sendAuroraMessage);
  els.auroraInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendAuroraMessage();
    }
  });
  els.pdfButton?.addEventListener("click", generateStudentPdf);
  window.beginStudentProjectFlow = beginStudentProjectFlow;
  window.beginStudentTaskFlow = beginStudentTaskFlow;
}

function beginStudentProjectFlow() {
  state.setupMode = "new-project";
  state.pendingProject = null;
  resetSetupForm();
  setSetupStep("project");
  showPanel("setup");
}

function beginStudentTaskFlow() {
  if (!state.project) {
    beginStudentProjectFlow();
    return;
  }
  state.setupMode = "new-task";
  state.pendingProject = state.project;
  els.studyName.value = state.project.name || "";
  els.studyContext.value = state.project.context || "";
  els.existingProjectNote.textContent = `Adding a new task to project "${state.project.name}". Project details stay locked here, just like the main GAIA flow.`;
  els.existingProjectNote.style.display = "block";
  els.studyName.disabled = true;
  els.studyContext.disabled = true;
  resetTaskFields();
  setSetupStep("task");
  showPanel("setup");
}

async function loadDashboard() {
  try {
    state.projects = await listProjects();
    state.taskIndex.clear();
    state.projectTasks.clear();
    for (const project of state.projects) {
      const tasks = await listTasks(project.id);
      state.projectTasks.set(project.id, tasks);
      if (tasks.length) state.taskIndex.set(project.id, tasks[0]);
    }
    renderRecentStudies();
    renderProjectsHub();
    renderProjectOverview();
  } catch (error) {
    setFlash(error.message || "Could not load projects.", "error");
  }
}

function resetSetupForm() {
  state.pendingProject = null;
  els.studyName.disabled = false;
  els.studyContext.disabled = false;
  els.studyName.value = "";
  els.studyContext.value = "";
  els.existingProjectNote.style.display = "none";
  els.existingProjectNote.textContent = "";
  resetTaskFields();
}

function resetTaskFields() {
  els.taskName.value = "";
  els.taskDescription.value = "";
  els.fileInput.value = "";
  els.fileList.innerHTML = "";
  els.mappingPanel.style.display = "none";
  state.selectedFiles = [];
  state.previewPoints = [];
  setStudentMode("single");
  setStudentData("raw");
  setStudentCoord("wgs84");
}

function setSetupStep(step) {
  const onProject = step === "project";
  els.setupProjectPane.style.display = onProject ? "block" : "none";
  els.studyForm.style.display = onProject ? "none" : "block";
  els.setupStepProject.classList.toggle("active", onProject);
  els.setupStepTask.classList.toggle("active", !onProject);
  els.setupStepProject.querySelector(".snum")?.classList.toggle("active", onProject);
  els.setupStepTask.querySelector(".snum")?.classList.toggle("active", !onProject);
}

function renderRecentStudies() {
  if (!state.projects.length) {
    els.recentStudies.innerHTML = "<div class='sb-empty'>No projects yet.</div>";
    return;
  }
  els.recentStudies.innerHTML = state.projects.map((project) => {
    return `<button class="sbi" data-project-id="${project.id}" title="${escapeHtml(project.name)}">${escapeHtml(project.name)}</button>`;
  }).join("");
  els.recentStudies.querySelectorAll("[data-project-id]").forEach((button) => {
    button.addEventListener("click", async () => {
      await openProject(button.dataset.projectId, "project");
    });
  });
}

function renderProjectsHub() {
  if (els.projectsListCount) {
    els.projectsListCount.textContent = `${state.projects.length} project${state.projects.length === 1 ? "" : "s"}`;
  }
  if (!els.projectsListHost) return;
  if (!state.projects.length) {
    els.projectsListHost.innerHTML = "<div class='card' style='max-width:560px'><div style='font-size:13px;color:var(--text3);line-height:1.8;font-weight:500'>No projects yet. Create your first project to start the student workflow.</div></div>";
    return;
  }
  els.projectsListHost.innerHTML = state.projects.map((project) => {
    const tasks = state.projectTasks.get(project.id) || [];
    return `
      <div class="proj-task-card" data-project-card="${project.id}">
        <div class="proj-task-title">${escapeHtml(project.name)}</div>
        <div class="proj-task-desc">${escapeHtml(project.context || "No project context saved yet.")}</div>
        <div class="proj-task-meta">
          <span class="badge bg">${tasks.length} task${tasks.length === 1 ? "" : "s"}</span>
          <span class="badge bg">${tasks.length ? "Ready" : "Project only"}</span>
        </div>
      </div>
    `;
  }).join("");
  els.projectsListHost.querySelectorAll("[data-project-card]").forEach((card) => {
    card.addEventListener("click", () => openProject(card.dataset.projectCard, "project"));
  });
}

function renderProjectOverview() {
  if (!els.projTitle) return;
  if (!state.project) {
    els.projTitle.textContent = "Project";
    els.projSub.textContent = "Project overview";
    els.projContext.textContent = "No project selected.";
    els.projTaskCount.textContent = "0 tasks";
    els.projTaskList.innerHTML = "<div class='card'><div style='font-size:12px;color:var(--text3);line-height:1.7'>Select a project from the projects hub or sidebar to view its tasks.</div></div>";
    return;
  }
  const tasks = state.projectTasks.get(state.project.id) || [];
  els.projTitle.textContent = state.project.name || "Project";
  els.projSub.textContent = tasks.length ? `${tasks.length} task${tasks.length === 1 ? "" : "s"} available` : "No tasks yet";
  els.projContext.textContent = state.project.context || "No project context saved yet.";
  els.projTaskCount.textContent = `${tasks.length} task${tasks.length === 1 ? "" : "s"}`;
  if (!tasks.length) {
    els.projTaskList.innerHTML = "<div class='card'><div style='font-size:12px;color:var(--text3);line-height:1.7'>This project has no tasks yet. Add a task to continue to analysis.</div></div>";
    return;
  }
  els.projTaskList.innerHTML = tasks.map((task) => `
    <div class="proj-task-card" data-task-card="${task.id}">
      <div class="proj-task-title">${escapeHtml(task.name)}</div>
      <div class="proj-task-desc">${escapeHtml(task.description || "No task description saved yet.")}</div>
      <div class="proj-task-meta">
        <span class="badge bg">${escapeHtml(task.processing_mode || "single")}</span>
        <span class="badge bg">${escapeHtml(task.data_state || "raw")}</span>
      </div>
    </div>
  `).join("");
  els.projTaskList.querySelectorAll("[data-task-card]").forEach((card) => {
    card.addEventListener("click", async () => {
      state.task = await fetchTask(state.project.id, card.dataset.taskCard);
      updateStudySummary();
      renderReviewSummary();
      showPanel("analysis");
      setFlash("Loaded task analysis configuration.", "success");
    });
  });
}

async function openProject(projectId, panel = "project") {
  const project = state.projects.find((item) => item.id === projectId);
  if (!project) return;
  state.project = project;
  const tasks = state.projectTasks.get(project.id) || [];
  state.task = tasks.length ? await fetchTask(project.id, tasks[0].id) : null;
  state.results = null;
  state.previewPoints = [];
  updateStudySummary();
  renderProjectOverview();
  renderReviewSummary();
  showPanel(panel);
}

async function handleStudyCreate(event) {
  event.preventDefault();
  const files = Array.from(els.fileInput.files || []);
  if (!files.length) {
    setFlash("Upload at least one CSV file for the task.", "error");
    return;
  }
  const mapping = collectMapping();
  if (!mapping.latitude || !mapping.longitude || !mapping.magnetic_field) {
    setFlash("Map latitude, longitude, and magnetic field before saving the project task.", "error");
    return;
  }
  if (els.coordUtm.checked && !mapping.utm_zone) {
    setFlash("Enter the UTM zone to preview and process a UTM task.", "error");
    return;
  }
  try {
    setFlash(state.setupMode === "new-task" ? "Creating task..." : "Creating project and task...", "info");
    const project = state.setupMode === "new-task"
      ? state.pendingProject
      : await createProject({
          name: els.studyName.value.trim(),
          context: els.studyContext.value.trim(),
        });
    const formData = new FormData();
    formData.set("name", els.taskName.value.trim());
    formData.set("description", els.taskDescription.value.trim());
    formData.set("data_state", els.dataCorrected.checked ? "corrected" : "raw");
    formData.set("processing_mode", els.modeMulti.checked ? "multi" : "single");
    formData.set("column_mapping", JSON.stringify(mapping));
    files.forEach((file) => formData.append("survey_files", file, file.name));
    const task = await createTask(project.id, formData);
    state.project = project;
    state.task = task;
    state.results = null;
    updateStudySummary();
    setSetupStep("project");
    renderReviewSummary();
    setFlash(state.setupMode === "new-task" ? "Task saved. Choose the student analysis options next." : "Project and task saved. Choose the student analysis options next.", "success");
    await loadDashboard();
    showPanel("analysis");
  } catch (error) {
    setFlash(error.message || "Could not create the project task.", "error");
  }
}

function handleSetupProjectNext() {
  if (state.setupMode === "new-task") {
    setSetupStep("task");
    return;
  }
  if (!els.studyName.value.trim()) {
    setFlash("Enter a project name before continuing to task setup.", "error");
    return;
  }
  if (!els.studyContext.value.trim()) {
    setFlash("Add project context before continuing to task setup.", "error");
    return;
  }
  setFlash("", "info");
  setSetupStep("task");
}

async function handleFiles() {
  const files = Array.from(els.fileInput.files || []);
  state.selectedFiles = files;
  if (els.modeSingle.checked && files.length > 1) {
    setFlash("Single-line mode uses one CSV file. Switch to multi-line mode for multiple files.", "error");
    els.fileInput.value = "";
    els.fileList.innerHTML = "";
    state.selectedFiles = [];
    state.previewPoints = [];
    return;
  }
  els.fileList.innerHTML = files.map((file) => `<span class="cpill">${escapeHtml(file.name)}</span>`).join("");
  if (!files.length) {
    els.mappingPanel.style.display = "none";
    state.previewPoints = [];
    renderReviewSummary();
    return;
  }
  const headers = await extractHeaders(files[0]);
  populateMapping(headers);
  els.mappingPanel.style.display = "block";
  await rebuildPreviewPointsFromFiles();
}

async function rebuildPreviewPointsFromFiles() {
  const files = state.selectedFiles.length ? state.selectedFiles : Array.from(els.fileInput.files || []);
  const mapping = collectMapping();
  if (!files.length || !mapping.latitude || !mapping.longitude) {
    state.previewPoints = [];
    renderReviewSummary();
    return;
  }
  try {
    state.previewPoints = await buildPreviewPoints(files, mapping);
  } catch {
    state.previewPoints = [];
  }
  renderReviewSummary();
  if (state.currentPanel === "preview") {
    await renderReviewMap();
  }
}

async function extractHeaders(file) {
  const text = await file.text();
  const firstLine = (text || "").split(/\r?\n/, 1)[0] || "";
  return parseCsvLine(firstLine).map((item) => item.trim()).filter(Boolean);
}

function parseCsvLine(line) {
  const values = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "\"") {
      if (inQuotes && line[index + 1] === "\"") {
        current += "\"";
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function populateMapping(headers) {
  [els.latSelect, els.lonSelect, els.magSelect, els.hourSelect, els.minuteSelect, els.secondSelect].forEach((select) => {
    select.innerHTML = "<option value=''>Select column</option>" + headers.map((header) => `<option value="${escapeHtml(header)}">${escapeHtml(header)}</option>`).join("");
  });
  els.latSelect.value = pickDefault(headers, ["lat", "northing", "y"]);
  els.lonSelect.value = pickDefault(headers, ["lon", "long", "easting", "x"]);
  els.magSelect.value = pickDefault(headers, ["mag", "tmf", "field", "nt"]);
  els.hourSelect.value = pickDefault(headers, ["hour", "hh"]);
  els.minuteSelect.value = pickDefault(headers, ["minute", "min", "mm"]);
  els.secondSelect.value = pickDefault(headers, ["second", "sec", "ss"]);
}

function pickDefault(headers, hints) {
  return headers.find((header) => hints.some((hint) => header.toLowerCase().includes(hint))) || "";
}

function collectMapping() {
  const mapping = {
    latitude: els.latSelect.value,
    longitude: els.lonSelect.value,
    magnetic_field: els.magSelect.value,
    coordinate_system: els.coordUtm.checked ? "utm" : "wgs84",
  };
  if (els.dataRaw.checked) {
    if (els.hourSelect.value) mapping.hour = els.hourSelect.value;
    if (els.minuteSelect.value) mapping.minute = els.minuteSelect.value;
    if (els.secondSelect.value) mapping.second = els.secondSelect.value;
  }
  if (els.coordUtm.checked) {
    mapping.utm_zone = Number(els.utmZone.value || 0) || null;
    mapping.utm_hemisphere = els.utmHemisphere.value || "N";
  }
  return mapping;
}

function collectAnalysis() {
  const corrections = [];
  if (els.dataRaw.checked) corrections.push("diurnal");
  if (els.igrfToggle.checked) corrections.push("igrf");
  if (els.filterToggle.checked) corrections.push("filtering");
  return {
    corrections,
    filter_type: els.filterToggle.checked ? els.filterType.value : null,
    filter_cutoff_stations: els.filterToggle.checked ? Number(els.filterCutoff.value || 12) : null,
    survey_date: els.igrfToggle.checked && els.igrfDate.value ? `${els.igrfDate.value}T00:00:00Z` : null,
  };
}

async function handleReviewOpen() {
  if (!state.project || !state.task) {
    setFlash("Save the project task before opening preview.", "error");
    return;
  }
  const analysis = collectAnalysis();
  if (analysis.corrections.includes("igrf") && !analysis.survey_date) {
    setFlash("IGRF removal needs a survey date.", "error");
    return;
  }
  try {
    setFlash("Saving analysis settings...", "info");
    state.task = await saveAnalysis(state.project.id, state.task.id, analysis);
    showPanel("preview");
    renderReviewSummary();
    await renderReviewMap();
    setFlash("Preview the uploaded stations and settings before processing.", "success");
  } catch (error) {
    setFlash(error.message || "Could not save the analysis settings.", "error");
  }
}

async function handleProcessingRun() {
  if (!state.project || !state.task) {
    setFlash("Save the project task before running processing.", "error");
    return;
  }
  try {
    setFlash("Starting student processing...", "info");
    const run = await startProcessing(state.task.id);
    state.run = run;
    showPanel("processing");
    await pollRun(run.id);
  } catch (error) {
    setFlash(error.message || "Could not start processing.", "error");
  }
}

async function pollRun(runId) {
  els.runStatus.textContent = "Processing started...";
  let attempts = 0;
  while (attempts < 180) {
    const run = await fetchRun(runId);
    state.run = run;
    els.runStatus.textContent = `${run.status || "running"}${run.qa_status ? ` - QA ${run.qa_status}` : ""}`;
    if (run.status === "completed") {
      state.results = await fetchResults(state.project.id, state.task.id);
      setFlash("Processing completed. Results are ready.", "success");
      showPanel("results");
      renderResults();
      return;
    }
    if (run.status === "failed") {
      setFlash(run.error || "Processing failed.", "error");
      return;
    }
    await wait(3000);
    attempts += 1;
  }
  setFlash("Processing is still running. You can keep this tab open and try again shortly.", "info");
}

function renderResults() {
  if (!state.results) return;
  const points = Array.isArray(state.results.points) ? state.results.points : [];
  const validation = state.results.validation_summary || state.results.qa_report?.validation || {};
  const lineIds = [...new Set(points.map((point) => String(point.line_id || "line-1")))];
  state.selectedLine = lineIds.includes(state.selectedLine) ? state.selectedLine : (lineIds[0] || "");
  els.lineSelect.innerHTML = lineIds.map((lineId) => `<option value="${escapeHtml(lineId)}">${escapeHtml(lineId)}</option>`).join("");
  els.lineSelect.value = state.selectedLine;
  const fieldValues = points.map((point) => Number(point.magnetic)).filter(Number.isFinite);
  const min = fieldValues.length ? Math.min(...fieldValues).toFixed(2) : "n/a";
  const max = fieldValues.length ? Math.max(...fieldValues).toFixed(2) : "n/a";
  els.resultsSummary.innerHTML = `
    <div class="metric"><strong>${points.length}</strong><span>stations</span></div>
    <div class="metric"><strong>${validation.line_count || lineIds.length || 1}</strong><span>line groups</span></div>
    <div class="metric"><strong>${min}</strong><span>min nT</span></div>
    <div class="metric"><strong>${max}</strong><span>max nT</span></div>
  `;
  const warnings = [
    ...(validation.warnings || []),
    ...((state.results.qa_report?.warnings) || []),
  ].slice(0, 6);
  els.warnings.innerHTML = warnings.length
    ? warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join("")
    : "<li>No major QA warnings were stored for this run.</li>";
  renderChart(points.filter((point) => String(point.line_id || "line-1") === state.selectedLine));
}

function renderChart(points) {
  if (!points.length) {
    els.chart.innerHTML = "<div class='chart-empty'>No points available for plotting.</div>";
    return;
  }
  const series = points.map((point, index) => ({
    x: Number.isFinite(Number(point.along_line_m)) ? Number(point.along_line_m) : index,
    y: Number(point.magnetic),
  })).filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (series.length < 2) {
    els.chart.innerHTML = "<div class='chart-empty'>Not enough plotted points for a line chart.</div>";
    return;
  }
  const dark = document.documentElement.dataset.theme === "dark";
  const bgColor = dark ? "#1b261c" : "#f6f8f5";
  const axisColor = dark ? "#3a4e3c" : "#c8d4cb";
  const lineColor = dark ? "#52d878" : "#22803c";
  const labelColor = dark ? "#a9c7b0" : "#557160";
  const width = 760;
  const height = 260;
  const pad = 32;
  const xMin = Math.min(...series.map((point) => point.x));
  const xMax = Math.max(...series.map((point) => point.x));
  const yMin = Math.min(...series.map((point) => point.y));
  const yMax = Math.max(...series.map((point) => point.y));
  const scaleX = (value) => pad + ((value - xMin) / Math.max(xMax - xMin, 1)) * (width - pad * 2);
  const scaleY = (value) => height - pad - ((value - yMin) / Math.max(yMax - yMin, 1)) * (height - pad * 2);
  const path = series.map((point, index) => `${index === 0 ? "M" : "L"}${scaleX(point.x).toFixed(2)},${scaleY(point.y).toFixed(2)}`).join(" ");
  els.chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="chart-svg" aria-label="Student magnetic profile">
      <rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="${bgColor}"></rect>
      <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="${axisColor}" stroke-width="1.5"></line>
      <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${height - pad}" stroke="${axisColor}" stroke-width="1.5"></line>
      <path d="${path}" fill="none" stroke="${lineColor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></path>
      <text x="${pad}" y="${pad - 8}" font-size="11" fill="${labelColor}" font-family="Manrope,sans-serif">magnetic field (nT)</text>
      <text x="${width / 2}" y="${height - 6}" font-size="11" fill="${labelColor}" font-family="Manrope,sans-serif" text-anchor="middle">distance / station order</text>
    </svg>
  `;
}

async function sendAuroraMessage() {
  const question = els.auroraInput.value.trim();
  if (!question || !state.project || !state.task) return;
  appendChat("user", question);
  state.history.push({role: "user", content: question});
  els.auroraInput.value = "";
  try {
    const response = await askAurora({
      project_id: state.project.id,
      task_id: state.task.id,
      question,
      history: state.history,
      ui_context: {
        selected_line: state.selectedLine,
        point_count: state.results?.points?.length || 0,
      },
    });
    const message = response.message || response.summary || "Aurora did not return a response.";
    appendChat("assistant", message);
    state.history.push({role: "assistant", content: message});
    state.history = state.history.slice(-20);
  } catch (error) {
    appendChat("assistant", error.message || "Aurora is unavailable right now.");
  }
}

function appendChat(role, text) {
  const item = document.createElement("div");
  item.className = role === "user" ? "chat-user" : "chat-ai";
  item.textContent = text;
  els.auroraBody.appendChild(item);
  els.auroraBody.scrollTop = els.auroraBody.scrollHeight;
}

async function generateStudentPdf() {
  if (!state.task) return;
  try {
    els.pdfStatus.textContent = "Generating PDF...";
    const job = await generatePdf(state.task.id, {sections: ["QA summary"]});
    const artifact = (job.details?.artifacts || []).find((item) => item.file_name?.toLowerCase().endsWith(".pdf"));
    if (artifact?.signed_url) {
      window.open(artifact.signed_url, "_blank", "noopener");
      els.pdfStatus.textContent = "PDF ready in a new tab.";
      return;
    }
    els.pdfStatus.textContent = artifact ? "PDF export finished." : "PDF export finished, but no download URL was returned.";
  } catch (error) {
    els.pdfStatus.textContent = error.message || "Could not generate the PDF report.";
  }
}

function showPanel(name) {
  if (["analysis", "preview", "processing", "results"].includes(name) && !state.task) {
    setFlash("Open a project task first to continue through the workflow.", "info");
    name = state.project ? "project" : "projects";
  }
  state.currentPanel = name;
  const screenHome = document.getElementById("screen-home");
  if (screenHome) {
    const isHome = name === "home";
    screenHome.style.display = isHome ? "flex" : "none";
    screenHome.classList.toggle("active", isHome);
  }
  const screenSetup = document.getElementById("screen-setup");
  if (screenSetup) {
    const isSetup = name === "setup";
    screenSetup.style.display = isSetup ? "flex" : "none";
    screenSetup.classList.toggle("active", isSetup);
  }
  const screenProjects = document.getElementById("screen-projects");
  if (screenProjects) {
    const isProjects = name === "projects";
    screenProjects.style.display = isProjects ? "flex" : "none";
    screenProjects.classList.toggle("active", isProjects);
  }
  const screenProject = document.getElementById("screen-project");
  if (screenProject) {
    const isProject = name === "project";
    screenProject.style.display = isProject ? "flex" : "none";
    screenProject.classList.toggle("active", isProject);
  }
  [
    [els.analysisPanel, "analysis"],
    [els.reviewPanel, "preview"],
    [els.processingPanel, "processing"],
    [els.resultsPanel, "results"],
  ].forEach(([el, key]) => {
    if (!el) return;
    const isActive = name === key;
    el.style.display = isActive ? "flex" : "none";
    el.classList.toggle("active", isActive);
  });
  updateWorkflowUi();
}
window._showPanel = showPanel;

function updateWorkflowUi() {
  const labelMap = {
    home: "Home",
    projects: "Projects",
    project: "Project",
    setup: "Projects",
    analysis: "Analysis",
    preview: "Preview",
    processing: "Processing",
    results: "Results",
  };
  els.currentStepChip.textContent = labelMap[state.currentPanel] || labelMap.home;
  const stepMap = {
    home: "home",
    projects: "projects",
    project: "projects",
    setup: "projects",
    analysis: "analysis",
    preview: "preview",
    processing: "processing",
    results: "results",
  };
  document.querySelectorAll("[data-step-pill]").forEach((el) => {
    el.classList.toggle("active", el.dataset.stepPill === stepMap[state.currentPanel]);
  });
  const sidebar = document.getElementById("sidebar");
  if (sidebar) sidebar.classList.toggle("off", state.currentPanel === "home");
}

function updateStudySummary() {
  if (!state.project || !state.task) {
    els.studentStudySummary.innerHTML = "No project loaded yet";
    return;
  }
  els.studentStudySummary.innerHTML = `<strong>Project:</strong> ${escapeHtml(state.project.name)}<br><strong>Task:</strong> ${escapeHtml(state.task.name)}`;
}

function renderReviewSummary() {
  const summaryItems = [];
  if (state.project) summaryItems.push(`Project: ${state.project.name}`);
  if (state.task) summaryItems.push(`Task: ${state.task.name}`);
  if (state.selectedFiles.length) summaryItems.push(`Files selected: ${state.selectedFiles.length}`);
  if (state.previewPoints.length) summaryItems.push(`Previewed stations: ${state.previewPoints.length}`);
  summaryItems.push(`Geometry: ${els.modeMulti.checked ? "Multi line" : "Single line"}`);
  summaryItems.push(`Coordinate system: ${els.coordUtm.checked ? "UTM" : "WGS84"}`);
  els.reviewSummaryList.innerHTML = summaryItems.length
    ? summaryItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
    : "<li>No project selected yet.</li>";

  const checks = [];
  checks.push(els.igrfToggle.checked ? `IGRF removal will run using survey date ${els.igrfDate.value || "not set yet"}.` : "IGRF removal is off.");
  checks.push(els.filterToggle.checked ? `${els.filterType.value} filtering will run with a cutoff of ${els.filterCutoff.value || 12} stations.` : "Filtering is off.");
  checks.push(els.dataRaw.checked ? "Diurnal correction remains part of the raw-data student flow." : "Raw-data diurnal handling is skipped because the dataset is marked corrected.");
  checks.push(state.previewPoints.length ? "The preview map uses the uploaded station coordinates and the current column mapping." : "No map preview points are available yet. Upload a file and complete the column mapping.");
  els.reviewChecksList.innerHTML = checks.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

async function buildPreviewPoints(files, mapping) {
  const preview = [];
  let lineIndex = 1;
  for (const file of files) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) {
      lineIndex += 1;
      continue;
    }
    const headers = parseCsvLine(lines[0]).map((header) => header.trim());
    const latIndex = headers.indexOf(mapping.latitude);
    const lonIndex = headers.indexOf(mapping.longitude);
    const magIndex = headers.indexOf(mapping.magnetic_field);
    if (latIndex === -1 || lonIndex === -1) {
      lineIndex += 1;
      continue;
    }
    for (let rowIndex = 1; rowIndex < lines.length && preview.length < 400; rowIndex += 1) {
      const row = parseCsvLine(lines[rowIndex]);
      const magnetic = magIndex >= 0 ? Number(row[magIndex]) : null;
      const point = normalizePreviewPoint(row[latIndex], row[lonIndex], mapping);
      if (!point) continue;
      preview.push({...point, line_id: `line-${lineIndex}`, magnetic: Number.isFinite(magnetic) ? magnetic : null, source: file.name});
    }
    lineIndex += 1;
  }
  return preview;
}

function normalizePreviewPoint(latRaw, lonRaw, mapping) {
  const first = Number(latRaw);
  const second = Number(lonRaw);
  if (!Number.isFinite(first) || !Number.isFinite(second)) return null;
  if (mapping.coordinate_system === "utm") {
    if (!mapping.utm_zone) return null;
    return utmToLatLon(first, second, mapping.utm_zone, mapping.utm_hemisphere || "N");
  }
  if (Math.abs(first) > 90 || Math.abs(second) > 180) return null;
  return {latitude: first, longitude: second};
}

function utmToLatLon(easting, northing, zoneNumber, hemisphere) {
  if (!Number.isFinite(easting) || !Number.isFinite(northing) || !Number.isFinite(zoneNumber)) return null;
  const a = 6378137;
  const e = 0.081819191;
  const e1sq = 0.006739497;
  const k0 = 0.9996;
  const x = easting - 500000;
  let y = northing;
  if (String(hemisphere || "N").toUpperCase() === "S") y -= 10000000;
  const longOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const m = y / k0;
  const mu = m / (a * (1 - Math.pow(e, 2) / 4 - 3 * Math.pow(e, 4) / 64 - 5 * Math.pow(e, 6) / 256));
  const phi1 =
    mu +
    (3 * e / 2 - 27 * Math.pow(e, 3) / 32) * Math.sin(2 * mu) +
    (21 * Math.pow(e, 2) / 16 - 55 * Math.pow(e, 4) / 32) * Math.sin(4 * mu) +
    (151 * Math.pow(e, 3) / 96) * Math.sin(6 * mu);
  const n1 = a / Math.sqrt(1 - Math.pow(e * Math.sin(phi1), 2));
  const t1 = Math.pow(Math.tan(phi1), 2);
  const c1 = e1sq * Math.pow(Math.cos(phi1), 2);
  const r1 = a * (1 - Math.pow(e, 2)) / Math.pow(1 - Math.pow(e * Math.sin(phi1), 2), 1.5);
  const d = x / (n1 * k0);
  const lat =
    phi1 -
    (n1 * Math.tan(phi1) / r1) *
      (Math.pow(d, 2) / 2 -
        (5 + 3 * t1 + 10 * c1 - 4 * Math.pow(c1, 2) - 9 * e1sq) * Math.pow(d, 4) / 24 +
        (61 + 90 * t1 + 298 * c1 + 45 * Math.pow(t1, 2) - 252 * e1sq - 3 * Math.pow(c1, 2)) * Math.pow(d, 6) / 720);
  const lon =
    (d -
      (1 + 2 * t1 + c1) * Math.pow(d, 3) / 6 +
      (5 - 2 * c1 + 28 * t1 - 3 * Math.pow(c1, 2) + 8 * e1sq + 24 * Math.pow(t1, 2)) * Math.pow(d, 5) / 120) /
    Math.cos(phi1);
  return {
    latitude: lat * (180 / Math.PI),
    longitude: longOrigin + lon * (180 / Math.PI),
  };
}

async function renderReviewMap() {
  if (!state.previewPoints.length) {
    els.reviewMap.innerHTML = "<div class='map-empty'>Upload and map your CSV columns to preview measured stations on Google Maps before processing.</div>";
    return;
  }
  try {
    const maps = await ensureGoogleMaps();
    els.reviewMap.innerHTML = "";
    const map = new maps.Map(els.reviewMap, {
      center: {lat: state.previewPoints[0].latitude, lng: state.previewPoints[0].longitude},
      zoom: 13,
      mapTypeId: "terrain",
      streetViewControl: false,
      mapTypeControl: true,
      fullscreenControl: false,
      gestureHandling: "greedy",
    });
    const bounds = new maps.LatLngBounds();
    state.previewPoints.forEach((point) => {
      const marker = new maps.Marker({
        map,
        position: {lat: Number(point.latitude), lng: Number(point.longitude)},
        title: point.source || "Survey station",
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 4,
          fillColor: "#22803c",
          fillOpacity: 0.8,
          strokeColor: "#14582b",
          strokeWeight: 1,
        },
      });
      bounds.extend(marker.getPosition());
    });
    map.fitBounds(bounds);
  } catch (error) {
    els.reviewMap.innerHTML = `<div class="map-empty">${escapeHtml(error.message || "Could not load the Google Maps preview.")}</div>`;
  }
}

async function ensureGoogleMaps() {
  if (window.google?.maps) return window.google.maps;
  if (!state.mapsApiKey) {
    const payload = await fetchMapsKey();
    state.mapsApiKey = payload?.apiKey || "";
  }
  if (!state.mapsApiKey) throw new Error("Google Maps API key is not configured for the student preview page.");
  if (!document.querySelector("script[data-student-maps='1']")) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(state.mapsApiKey)}`;
      script.async = true;
      script.defer = true;
      script.dataset.studentMaps = "1";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load Google Maps."));
      document.head.appendChild(script);
    });
  }
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (window.google?.maps) return window.google.maps;
    await wait(100);
  }
  throw new Error("Google Maps loaded, but the Maps library is still unavailable.");
}

function setFlash(message, tone = "info") {
  els.flash.textContent = message;
  els.flash.dataset.tone = tone;
  els.flash.style.display = message ? "block" : "none";
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

