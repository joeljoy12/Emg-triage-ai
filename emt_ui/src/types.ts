export const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

export type TriageLevel = "Immediate" | "Delayed" | "Minor" | "Expectant";
export type AssessmentStatus = "Pending" | "Assessed" | "Reassessment due";
export type ViewId =
  | "dashboard"
  | "patients"
  | "triage"
  | "cases"
  | "incidents"
  | "analytics"
  | "settings";

export type HealthStatus = {
  ok: boolean;
  offline?: boolean;
  llm?: string;
  llm_ready?: boolean;
  ollama_available?: boolean;
  openai_available?: boolean;
  database?: string;
};

export type TriageIn = {
  description: string;
  vitals?: {
    resp_rate?: number | null;
    pulse?: string | null;
    cap_refill?: string | number | null;
  } | null;
  patient_name?: string;
  age?: number;
  case_id?: number;
};

export type TriageOut = {
  triage_level: TriageLevel;
  actions: string[];
  reasoning: string;
  disclaimer: string;
  confidence?: number;
  ts?: string;
  id?: number;
  patient_id?: string;
  patient_name?: string;
  age?: number | null;
  status?: string;
  raw?: TriageIn;
};

export type CaseRecord = {
  id?: number;
  patient_id?: string;
  patient_name?: string;
  age?: number | null;
  description?: string;
  resp_rate?: number | null;
  pulse?: string | null;
  cap_refill?: string | number | null;
  triage_level?: TriageLevel | null;
  reasoning?: string | null;
  actions?: string[];
  confidence?: number | null;
  status?: string;
  ts?: number | string;
  updated_ts?: number | string;
  raw?: TriageIn | Record<string, unknown>;
  disclaimer?: string;
};

export const TRIAGE_LEVELS: TriageLevel[] = ["Immediate", "Delayed", "Minor", "Expectant"];

export const TRIAGE_COLORS: Record<TriageLevel, string> = {
  Immediate: "bg-[#DC2626] text-white",
  Delayed: "bg-[#D97706] text-black",
  Minor: "bg-[#15803D] text-white",
  Expectant: "bg-black text-white",
};

export const TRIAGE_BAR: Record<TriageLevel, string> = {
  Immediate: "#DC2626",
  Delayed: "#D97706",
  Minor: "#15803D",
  Expectant: "#000000",
};
