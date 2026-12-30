import type { AssessmentStatus, CaseRecord, TriageLevel } from "./types";

export function cx(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function toDate(value?: number | string | null): Date | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") {
    return new Date(value < 1e12 ? value * 1000 : value);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatTime(value?: number | string | null): string {
  const date = toDate(value);
  return date ? date.toLocaleString() : "—";
}

export function parseAge(record: CaseRecord): number | null {
  if (typeof record.age === "number") return record.age;
  const text = record.description || (record.raw as { description?: string } | undefined)?.description || "";
  const match = text.match(/\b(\d{1,3})\s*[MFmf]\b/) || text.match(/^(\d{1,3})\b/);
  return match ? Number(match[1]) : null;
}

export function caseDescription(record: CaseRecord): string {
  return record.description || (record.raw as { description?: string } | undefined)?.description || "";
}

export function caseVitals(record: CaseRecord) {
  const raw = record.raw as { vitals?: { resp_rate?: number | null; pulse?: string | null; cap_refill?: string | number | null } } | undefined;
  return {
    resp_rate: record.resp_rate ?? raw?.vitals?.resp_rate ?? null,
    pulse: record.pulse ?? raw?.vitals?.pulse ?? null,
    cap_refill: record.cap_refill ?? raw?.vitals?.cap_refill ?? null,
  };
}

export function patientId(record: CaseRecord, index: number): string {
  if (record.patient_id) return record.patient_id;
  if (record.id) return `CASE-${String(record.id).padStart(4, "0")}`;
  return `CASE-TMP-${index + 1}`;
}

export function patientName(record: CaseRecord): string {
  return record.patient_name?.trim() || "Anonymous";
}

export function assessmentStatus(record: CaseRecord): AssessmentStatus {
  if (!record.triage_level || record.status === "pending") return "Pending";
  const updated = toDate(record.updated_ts ?? record.ts);
  if (!updated) return "Assessed";
  const minutes = (Date.now() - updated.getTime()) / 60000;
  if (record.triage_level === "Immediate" && minutes >= 3) return "Reassessment due";
  if (record.triage_level === "Delayed" && minutes >= 15) return "Reassessment due";
  return "Assessed";
}

export function missingCriticalInfo(record: CaseRecord): string[] {
  if (!record.triage_level && record.status === "pending") {
    return ["Assessment not completed"];
  }
  const vitals = caseVitals(record);
  const missing: string[] = [];
  if (vitals.resp_rate == null) missing.push("respiratory rate");
  if (!vitals.pulse) missing.push("pulse");
  if (vitals.cap_refill == null || vitals.cap_refill === "") missing.push("capillary refill");
  return missing;
}

export function countByLevel(records: CaseRecord[]): Record<TriageLevel, number> {
  return {
    Immediate: records.filter((r) => r.triage_level === "Immediate").length,
    Delayed: records.filter((r) => r.triage_level === "Delayed").length,
    Minor: records.filter((r) => r.triage_level === "Minor").length,
    Expectant: records.filter((r) => r.triage_level === "Expectant").length,
  };
}
