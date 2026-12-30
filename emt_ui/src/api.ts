import { API_BASE, type CaseRecord, type HealthStatus, type TriageIn, type TriageOut } from "./types";

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export async function fetchHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_BASE}/health`);
  const data = await readJson<HealthStatus>(response);
  const ready = !!data.llm_ready;
  return {
    ...data,
    ollama_available: data.ollama_available ?? (data.llm === "ollama" && ready),
    openai_available: data.openai_available ?? (data.llm === "openai" && ready),
  };
}

export async function fetchCases(): Promise<CaseRecord[]> {
  const response = await fetch(`${API_BASE}/cases`);
  return readJson<CaseRecord[]>(response);
}

export async function runTriage(payload: TriageIn): Promise<TriageOut> {
  const response = await fetch(`${API_BASE}/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readJson<TriageOut>(response);
}

export async function registerPatient(payload: {
  description?: string;
  patient_name?: string;
  age?: number;
}): Promise<CaseRecord> {
  const response = await fetch(`${API_BASE}/patients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readJson<CaseRecord>(response);
}
