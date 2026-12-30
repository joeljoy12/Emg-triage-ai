import { useEffect, useMemo, useState } from "react";
import { runTriage } from "./api";
import { cx } from "./caseUtils";
import { TRIAGE_COLORS, type CaseRecord, type TriageIn, type TriageOut } from "./types";

type Props = {
  pendingCase?: CaseRecord | null;
  onCompleted?: () => void;
};

const fieldClass =
  "w-full rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-[#172B45] outline-none focus:ring-2 focus:ring-[#2563EB]";

export default function TriagePanel({ pendingCase, onCompleted }: Props) {
  const [patientName, setPatientName] = useState(pendingCase?.patient_name && pendingCase.patient_name !== "Anonymous" ? pendingCase.patient_name : "");
  const [age, setAge] = useState(pendingCase?.age != null ? String(pendingCase.age) : "");
  const [description, setDescription] = useState(
    pendingCase?.description || localStorage.getItem("triage_desc") || "40M, heavy forearm bleeding, pale, dizzy, responsive to voice"
  );
  const [respRate, setRespRate] = useState<string>("");
  const [pulse, setPulse] = useState<string>("");
  const [capRefill, setCapRefill] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TriageOut | null>(null);

  useEffect(() => {
    localStorage.setItem("triage_desc", description);
  }, [description]);

  useEffect(() => {
    if (!pendingCase) return;
    setPatientName(pendingCase.patient_name && pendingCase.patient_name !== "Anonymous" ? pendingCase.patient_name : "");
    setAge(pendingCase.age != null ? String(pendingCase.age) : "");
    setDescription(pendingCase.description || "");
    setResult(null);
    setError(null);
  }, [pendingCase]);

  const payload: TriageIn = useMemo(() => {
    const vitals: TriageIn["vitals"] = {};
    if (respRate !== "") vitals!.resp_rate = Number(respRate);
    if (pulse) vitals!.pulse = pulse;
    if (capRefill !== "") vitals!.cap_refill = capRefill;
    return {
      description: description.trim(),
      vitals: Object.keys(vitals!).length ? vitals : undefined,
      patient_name: patientName.trim() || undefined,
      age: age !== "" ? Number(age) : undefined,
      case_id: pendingCase?.id,
    };
  }, [description, respRate, pulse, capRefill, patientName, age, pendingCase]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const data = await runTriage(payload);
      setResult(data);
      onCompleted?.();
    } catch (err: any) {
      setError(err?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  }

  function fillExample(desc: string, rr?: number, nextPulse?: string, cap?: string) {
    setDescription(desc);
    setRespRate(rr !== undefined ? String(rr) : "");
    setPulse(nextPulse ?? "");
    setCapRefill(cap ?? "");
    setResult(null);
    setError(null);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <section className="xl:col-span-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-[#172B45]">New Triage Assessment</h2>
          {pendingCase && (
            <p className="mb-3 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#172B45]">
              Completing pending case {pendingCase.patient_id || pendingCase.id}.
            </p>
          )}
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-[#64748B]">Patient name</label>
                <input
                  className={fieldClass}
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Optional, defaults to Anonymous"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-[#64748B]">Age</label>
                <input
                  type="number"
                  min="0"
                  className={fieldClass}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm text-[#64748B]">Description</label>
              <textarea
                className={`${fieldClass} p-3`}
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., 40M, heavy forearm bleeding, pale, dizzy, responsive to voice"
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm text-[#64748B]">Respiratory Rate (breaths/min)</label>
                <input
                  type="number"
                  min="0"
                  className={fieldClass}
                  value={respRate}
                  onChange={(e) => setRespRate(e.target.value)}
                  placeholder="e.g., 28 or 40"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-[#64748B]">Pulse</label>
                <select className={fieldClass} value={pulse} onChange={(e) => setPulse(e.target.value)}>
                  <option value="">— optional —</option>
                  <option>strong</option>
                  <option>normal</option>
                  <option>weak</option>
                  <option>none</option>
                  <option>absent</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-[#64748B]">Capillary Refill</label>
                <select className={fieldClass} value={capRefill} onChange={(e) => setCapRefill(e.target.value)}>
                  <option value="">— optional —</option>
                  <option value="<2">&lt;2</option>
                  <option value="2">2</option>
                  <option value=">2">&gt;2</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className={cx(
                  "rounded-lg px-4 py-2 font-medium",
                  loading ? "bg-[#E2E8F0] text-[#64748B]" : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                )}
              >
                {loading ? "Triaging…" : "Run Triage"}
              </button>
              {error && <div className="text-sm text-[#172B45]">Unable to complete triage: {error}</div>}
            </div>
          </form>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <button
            onClick={() => fillExample("No breathing, no pulse", 0, "none", ">2")}
            className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-left text-sm text-[#172B45] hover:bg-[#F4F7FB]"
          >
            Expectant – no breathing + no pulse
          </button>
          <button
            onClick={() => fillExample("Respiratory rate 40/min, speaking in short phrases", 40, "strong", "<2")}
            className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-left text-sm text-[#172B45] hover:bg-[#F4F7FB]"
          >
            Immediate – RR &gt; 30
          </button>
          <button
            onClick={() => fillExample("Walking with small cuts, talking clearly", 18, "strong", "<2")}
            className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-left text-sm text-[#172B45] hover:bg-[#F4F7FB]"
          >
            Minor – ambulatory
          </button>
        </div>
      </section>

      <section className="xl:col-span-2">
        <div className="min-h-[220px] rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-[#172B45]">Result</h2>
          {!result ? (
            <div className="text-[#64748B]">Submit a case to see the triage result.</div>
          ) : (
            <ResultCard result={result} />
          )}
        </div>
      </section>
    </div>
  );
}

function ResultCard({ result }: { result: TriageOut }) {
  const color = TRIAGE_COLORS[result.triage_level] ?? "bg-black text-white";
  const [checked, setChecked] = useState<boolean[]>(() => new Array(result.actions.length).fill(false));

  useEffect(() => {
    setChecked(new Array(result.actions.length).fill(false));
  }, [result.actions.length]);

  function copyJSON() {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `triage_${result.triage_level.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className={cx("rounded-full px-3 py-1 text-sm font-semibold", color)}>{result.triage_level}</span>
        <button onClick={copyJSON} className="ml-auto rounded-lg border border-[#E2E8F0] px-3 py-1 text-sm text-[#172B45] hover:bg-[#F4F7FB]">
          Copy / Download JSON
        </button>
      </div>
      <div>
        <div className="mb-2 text-sm uppercase tracking-wide text-[#64748B]">Actions</div>
        <ul className="space-y-2">
          {result.actions.map((action, i) => (
            <li key={i} className="flex items-start gap-2 text-[#172B45]">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-[#E2E8F0]"
                checked={checked[i]}
                onChange={(e) => setChecked((prev) => prev.map((v, j) => (j === i ? e.target.checked : v)))}
              />
              <span className={checked[i] ? "text-[#64748B] line-through" : ""}>{action}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="mb-1 text-sm uppercase tracking-wide text-[#64748B]">Reasoning</div>
        <p className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-3 text-[#172B45]">{result.reasoning}</p>
      </div>
      <div className="text-xs text-[#64748B]">{result.disclaimer}</div>
    </div>
  );
}
