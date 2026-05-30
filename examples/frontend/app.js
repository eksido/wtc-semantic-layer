const state = {
  model: null,
  suggestions: null,
  graph: null,
};

const byId = (id) => document.getElementById(id);

const elements = {
  apiBase: byId("apiBase"),
  healthBtn: byId("healthBtn"),
  healthStatus: byId("healthStatus"),
  clearBtn: byId("clearBtn"),
  modelName: byId("modelName"),
  glossaryFile: byId("glossaryFile"),
  metricsFile: byId("metricsFile"),
  assetsFile: byId("assetsFile"),
  glossaryJson: byId("glossaryJson"),
  metricsJson: byId("metricsJson"),
  assetsJson: byId("assetsJson"),
  generateBtn: byId("generateBtn"),
  suggestBtn: byId("suggestBtn"),
  approveBtn: byId("approveBtn"),
  threshold: byId("threshold"),
  topK: byId("topK"),
  autoAccept: byId("autoAccept"),
  lastRun: byId("lastRun"),
  entityCount: byId("entityCount"),
  suggestionCount: byId("suggestionCount"),
  edgeCount: byId("edgeCount"),
  output: byId("output"),
};

function apiUrl(path) {
  return `${elements.apiBase.value.replace(/\/$/, "")}${path}`;
}

function parseJson(text, label) {
  if (!text.trim()) {
    throw new Error(`${label} is empty`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label} is invalid JSON: ${error.message}`, { cause: error });
  }
}

function inputPayload() {
  return {
    glossary: parseJson(elements.glossaryJson.value, "Glossary payload"),
    metrics: parseJson(elements.metricsJson.value, "Metrics payload"),
    assets: parseJson(elements.assetsJson.value, "Assets payload"),
  };
}

async function postJson(path, payload) {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `HTTP ${response.status}`);
  }
  return result;
}

function showOutput(payload) {
  elements.output.textContent = JSON.stringify(payload, null, 2);
  elements.entityCount.textContent = String(payload.entities?.length ?? state.model?.entities?.length ?? 0);
  elements.suggestionCount.textContent = String(
    payload.summary?.suggestions ?? state.suggestions?.summary?.suggestions ?? 0
  );
  elements.edgeCount.textContent = String(
    payload.summary?.approved_edges ?? state.graph?.summary?.approved_edges ?? 0
  );
}

function setLastRun(value) {
  elements.lastRun.textContent = value;
}

function setHealth(text, className) {
  elements.healthStatus.className = `pill ${className || ""}`.trim();
  elements.healthStatus.textContent = text;
}

async function withBusy(button, action) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Running";
  try {
    await action();
  } catch (error) {
    showOutput({ error: error.message });
    setLastRun("Error");
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

async function loadFileInto(fileInput, textArea) {
  const file = fileInput.files?.[0];
  if (!file) {
    return;
  }
  textArea.value = await file.text();
}

elements.glossaryFile.addEventListener("change", () =>
  loadFileInto(elements.glossaryFile, elements.glossaryJson)
);
elements.metricsFile.addEventListener("change", () =>
  loadFileInto(elements.metricsFile, elements.metricsJson)
);
elements.assetsFile.addEventListener("change", () =>
  loadFileInto(elements.assetsFile, elements.assetsJson)
);

elements.healthBtn.addEventListener("click", () =>
  withBusy(elements.healthBtn, async () => {
    const response = await fetch(apiUrl("/health"));
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || `HTTP ${response.status}`);
    }
    setHealth(`${payload.status} ${payload.version}`, "ok");
    showOutput(payload);
    setLastRun("Health checked");
  })
);

elements.generateBtn.addEventListener("click", () =>
  withBusy(elements.generateBtn, async () => {
    const payload = inputPayload();
    state.model = await postJson("/v1/models/generate", {
      model_name: elements.modelName.value || "enterprise",
      ...payload,
    });
    showOutput(state.model);
    setLastRun("Model generated");
  })
);

elements.suggestBtn.addEventListener("click", () =>
  withBusy(elements.suggestBtn, async () => {
    if (!state.model) {
      throw new Error("Generate a model before suggesting mappings");
    }
    const payload = inputPayload();
    state.suggestions = await postJson("/v1/mappings/suggest", {
      semantic_model: state.model,
      assets: payload.assets,
      threshold: Number(elements.threshold.value || 0.62),
      top_k: Number(elements.topK.value || 3),
    });
    showOutput(state.suggestions);
    setLastRun("Mappings suggested");
  })
);

elements.approveBtn.addEventListener("click", () =>
  withBusy(elements.approveBtn, async () => {
    if (!state.suggestions) {
      throw new Error("Generate suggestions before approving mappings");
    }
    const payload = inputPayload();
    const request = {
      suggestions: state.suggestions,
      semantic_model: state.model,
      assets: payload.assets,
    };
    if (elements.autoAccept.value.trim()) {
      request.auto_accept_threshold = Number(elements.autoAccept.value);
    }
    state.graph = await postJson("/v1/mappings/approve", request);
    showOutput(state.graph);
    setLastRun("Mappings approved");
  })
);

elements.clearBtn.addEventListener("click", () => {
  state.model = null;
  state.suggestions = null;
  state.graph = null;
  elements.glossaryJson.value = "";
  elements.metricsJson.value = "";
  elements.assetsJson.value = "";
  elements.output.textContent = "{}";
  elements.entityCount.textContent = "0";
  elements.suggestionCount.textContent = "0";
  elements.edgeCount.textContent = "0";
  setLastRun("Cleared");
});
