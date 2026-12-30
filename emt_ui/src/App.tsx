import { useEffect, useMemo, useState } from "react";
import { fetchCases, fetchHealth, registerPatient } from "./api";
import {
  assessmentStatus,
  caseDescription,
  countByLevel,
  cx,
  formatTime,
  missingCriticalInfo,
  parseAge,
  patientId,
  patientName,
  toDate,
} from "./caseUtils";
import { Icon, icons } from "./icons";
import TriagePanel from "./TriagePanel";
import {
  TRIAGE_BAR,
  TRIAGE_COLORS,
  TRIAGE_LEVELS,
  type CaseRecord,
  type HealthStatus,
  type TriageLevel,
  type ViewId,
} from "./types";

const NAV: { id: ViewId; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: icons.dashboard },
  { id: "patients", label: "Patient Management", icon: icons.patients },
  { id: "triage", label: "New Triage Assessment", icon: icons.triage },
  { id: "cases", label: "Recent Cases", icon: icons.cases },
  { id: "incidents", label: "Emergency Incidents", icon: icons.incidents },
  { id: "analytics", label: "Analytics", icon: icons.analytics },
  { id: "settings", label: "Settings", icon: icons.settings },
];

const PAGE_SIZE = 8;
const cardClass = "rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm";
const controlClass = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-[#172B45]";
const primaryBtn = "rounded-lg bg-[#2563EB] px-3 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]";

export default function App() {
  const [view, setView] = useState<ViewId>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | TriageLevel>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "Pending" | "Assessed" | "Reassessment due">("all");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CaseRecord | null>(null);
  const [pendingCase, setPendingCase] = useState<CaseRecord | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sessionActive, setSessionActive] = useState(true);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [nextHealth, nextCases] = await Promise.all([fetchHealth(), fetchCases()]);
      setHealth(nextHealth);
      setHealthError(null);
      setCases(Array.isArray(nextCases) ? nextCases : []);
    } catch (err: any) {
      setHealth(null);
      setHealthError(err?.message || "Backend unavailable");
      setError(err?.message || "Unable to load dashboard data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases
      .filter((record, index) => {
        const haystack = [patientId(record, index), patientName(record), caseDescription(record), record.triage_level || ""]
          .join(" ")
          .toLowerCase();
        const status = assessmentStatus(record);
        return (
          (!q || haystack.includes(q)) &&
          (levelFilter === "all" || record.triage_level === levelFilter) &&
          (statusFilter === "all" || status === statusFilter)
        );
      })
      .sort((a, b) => {
        const aTime = toDate(a.ts)?.getTime() ?? 0;
        const bTime = toDate(b.ts)?.getTime() ?? 0;
        return sortDir === "desc" ? bTime - aTime : aTime - bTime;
      });
  }, [cases, search, levelFilter, statusFilter, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const counts = countByLevel(cases);
  const pendingCount = cases.filter((record) => assessmentStatus(record) === "Pending").length;
  const assessedCount = cases.filter((record) => record.triage_level).length;

  const alerts = useMemo(() => {
    const items: { title: string; detail: string }[] = [];
    if (healthError) items.push({ title: "Backend connectivity problem", detail: healthError });
    cases.forEach((record, index) => {
      const status = assessmentStatus(record);
      const id = patientId(record, index);
      if (status === "Reassessment due") {
        items.push({ title: "Reassessment due", detail: `${id} is past the documented reassessment interval.` });
      }
      if (status === "Pending") {
        items.push({ title: "Incomplete assessment", detail: `${id} is registered and still pending triage.` });
      }
      const missing = missingCriticalInfo(record).filter((item) => item !== "Assessment not completed");
      if (record.triage_level && missing.length) {
        items.push({ title: "Missing critical information", detail: `${id} is missing ${missing.join(", ")}.` });
      }
    });
    return items;
  }, [cases, healthError]);

  function go(next: ViewId) {
    setView(next);
    setSidebarOpen(false);
    setPage(1);
  }

  if (!sessionActive) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FB] text-[#172B45]">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold">Session ended</h1>
          <p className="mt-2 text-sm text-[#64748B]">This demo has no authentication service. Resume the local session to continue.</p>
          <button className={`mt-4 ${primaryBtn} px-4`} onClick={() => setSessionActive(true)}>
            Resume session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#172B45]">
      <div className="flex min-h-screen">
        <aside
          className={cx(
            "fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-[#14243A] text-white transition-transform lg:static lg:translate-x-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="border-b border-white/10 px-4 py-4">
            <div className="text-xs uppercase tracking-[0.2em] text-[#93C5FD]">EMG</div>
            <div className="text-lg font-semibold">EMG Triage AI</div>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {NAV.map((item) => (
              <button
                key={item.id}
                onClick={() => go(item.id)}
                className={cx(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
                  view === item.id ? "bg-[#2563EB] text-white" : "text-slate-200 hover:bg-white/10"
                )}
              >
                <Icon d={item.icon} />
                {item.label}
              </button>
            ))}
          </nav>
          <div className="border-t border-white/10 p-4 text-sm">
            <div className="mb-3 text-slate-200">
              System status: {health?.ok ? "API connected" : "API unavailable"}
            </div>
            <div className="mb-3 flex items-center gap-2 text-slate-200">
              <Icon d={icons.user} />
              Demo operator
            </div>
            <button className="flex items-center gap-2 text-slate-200 hover:text-white" onClick={() => setSessionActive(false)}>
              <Icon d={icons.logout} />
              Logout
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <button className={controlClass + " lg:hidden"} onClick={() => setSidebarOpen((v) => !v)}>
                Menu
              </button>
              <div>
                <h1 className="text-lg font-semibold text-[#172B45]">
                  {view === "dashboard" ? "Emergency Overview" : NAV.find((item) => item.id === view)?.label}
                </h1>
                <p className="text-xs text-[#64748B]">{new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <label className="relative">
                  <span className="sr-only">Search</span>
                  <input
                    className="w-48 rounded-lg border border-[#E2E8F0] py-1.5 pl-8 pr-3 text-sm text-[#172B45] md:w-64"
                    placeholder="Search patients or cases"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                  <span className="absolute left-2 top-2 text-[#64748B]">
                    <Icon d={icons.search} />
                  </span>
                </label>
                <button
                  className="relative rounded-lg border border-[#E2E8F0] p-2 text-[#172B45]"
                  onClick={() => go("dashboard")}
                  aria-label={alerts.length ? `${alerts.length} operational alerts` : "Notifications"}
                >
                  <Icon d={icons.bell} />
                  {alerts.length > 0 && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-[#2563EB] px-1.5 text-[10px] text-white">{alerts.length}</span>
                  )}
                </button>
                <div className="relative">
                  <button className="rounded-lg border border-[#E2E8F0] p-2 text-[#172B45]" onClick={() => setProfileOpen((v) => !v)} aria-label="User profile">
                    <Icon d={icons.user} />
                  </button>
                  {profileOpen && (
                    <div className="absolute right-0 mt-2 w-44 rounded-lg border border-[#E2E8F0] bg-white p-2 text-sm shadow-sm">
                      <div className="px-2 py-1 text-[#64748B]">Demo operator</div>
                      <button className="w-full rounded px-2 py-1 text-left hover:bg-[#F4F7FB]" onClick={() => setSessionActive(false)}>
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 px-4 pb-3">
              <StatusChip label={health?.ok ? (health.offline ? "Offline Mode" : "Online Mode") : "API Unavailable"} ok={!!health?.ok} />
              {health?.ollama_available && <StatusChip label="Local AI Available" ok />}
              {health?.openai_available && <StatusChip label="OpenAI Fallback Available" ok />}
              {health && !health.ollama_available && !health.openai_available && <StatusChip label="AI Service Unavailable" ok={false} />}
            </div>
          </header>

          <main className="flex-1 space-y-4 p-4">
            {loading && <Banner text="Loading dashboard data…" />}
            {error && <Banner text={`Unable to load live data: ${error}`} tone="error" />}

            {view === "dashboard" && (
              <>
                <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <StatCard label="Total Patients" value={cases.length} icon={icons.patientsStat} />
                  <StatCard label="Immediate Priority" value={counts.Immediate} icon={icons.immediate} accent="text-[#DC2626]" />
                  <StatCard label="Delayed Priority" value={counts.Delayed} icon={icons.delayed} accent="text-[#D97706]" />
                  <StatCard label="Pending Assessments" value={pendingCount} icon={icons.pending} accent="text-[#2563EB]" />
                </section>

                <section className="grid gap-4 xl:grid-cols-3">
                  <div className={`${cardClass} xl:col-span-1`}>
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#64748B]">Patient priority distribution</h2>
                    {assessedCount === 0 ? (
                      <Empty text="No assessed patients yet." />
                    ) : (
                      <Distribution counts={counts} total={assessedCount} />
                    )}
                  </div>
                  <div className={`${cardClass} xl:col-span-2`}>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-semibold uppercase tracking-wide text-[#64748B]">Quick actions</h2>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <ActionButton label="Register Patient" onClick={() => setRegisterOpen(true)} />
                      <ActionButton label="Start Triage Assessment" onClick={() => go("triage")} />
                      <ActionButton label="View Patient Queue" onClick={() => go("patients")} />
                      <ActionButton label="Create Emergency Incident" onClick={() => go("incidents")} />
                    </div>
                  </div>
                </section>

                <QueueTable
                  rows={pageRows}
                  page={page}
                  pageCount={pageCount}
                  total={filtered.length}
                  levelFilter={levelFilter}
                  statusFilter={statusFilter}
                  sortDir={sortDir}
                  onLevel={setLevelFilter}
                  onStatus={setStatusFilter}
                  onSort={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                  onPage={setPage}
                  onRefresh={loadData}
                  onView={setSelected}
                />

                <section className="grid gap-4 xl:grid-cols-2">
                  <div className={cardClass}>
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#64748B]">Recent triage activity</h2>
                    {cases.length === 0 ? (
                      <Empty text="No triage activity recorded yet." />
                    ) : (
                      <ul className="space-y-3">
                        {cases.slice(0, 6).map((record, index) => (
                          <li key={patientId(record, index)} className="border-b border-[#E2E8F0] pb-2 text-sm last:border-0">
                            <div className="font-medium text-[#172B45]">
                              {assessmentStatus(record) === "Pending" ? "New patient registration" : "Completed assessment"}
                            </div>
                            <div className="text-[#64748B]">
                              {patientId(record, index)} · {formatTime(record.updated_ts ?? record.ts)}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className={cardClass}>
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#64748B]">Emergency alerts</h2>
                    {alerts.length === 0 ? (
                      <Empty text="No operational alerts from current records." />
                    ) : (
                      <ul className="space-y-3">
                        {alerts.slice(0, 8).map((alert, index) => (
                          <li key={index} className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-3 text-sm">
                            <div className="font-medium text-[#172B45]">{alert.title}</div>
                            <div className="text-[#64748B]">{alert.detail}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              </>
            )}

            {(view === "patients" || view === "cases") && (
              <QueueTable
                rows={pageRows}
                page={page}
                pageCount={pageCount}
                total={filtered.length}
                levelFilter={levelFilter}
                statusFilter={statusFilter}
                sortDir={sortDir}
                onLevel={setLevelFilter}
                onStatus={setStatusFilter}
                onSort={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                onPage={setPage}
                onRefresh={loadData}
                onView={setSelected}
              />
            )}

            {view === "triage" && (
              <TriagePanel
                pendingCase={pendingCase}
                onCompleted={() => {
                  setPendingCase(null);
                  loadData();
                }}
              />
            )}

            {view === "incidents" && (
              <div className={`${cardClass} p-6`}>
                <h2 className="text-base font-semibold">Emergency Incidents</h2>
                <p className="mt-2 text-sm text-[#64748B]">
                  This application does not currently store incident records. No incident data is available to display.
                </p>
              </div>
            )}

            {view === "analytics" && (
              <div className={cardClass}>
                <h2 className="mb-3 text-base font-semibold">Analytics</h2>
                {assessedCount === 0 ? <Empty text="No assessed cases available for analytics." /> : <Distribution counts={counts} total={assessedCount} />}
              </div>
            )}

            {view === "settings" && (
              <div className={cardClass}>
                <h2 className="text-base font-semibold">Settings</h2>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>API: {health?.ok ? "Connected" : "Unavailable"}</div>
                  <div>Selected LLM backend: {health?.llm || "Unknown"}</div>
                  <div>Local AI verified: {health?.ollama_available ? "Yes" : "No"}</div>
                  <div>OpenAI verified: {health?.openai_available ? "Yes" : "No"}</div>
                  <div>Database: {health?.database || "Not reported by API"}</div>
                </dl>
              </div>
            )}
          </main>
        </div>
      </div>

      {selected && (
        <DetailDrawer
          record={selected}
          onClose={() => setSelected(null)}
          onAssess={() => {
            setPendingCase(selected);
            setSelected(null);
            go("triage");
          }}
        />
      )}

      {registerOpen && (
        <RegisterModal
          onClose={() => setRegisterOpen(false)}
          onSave={async (payload) => {
            await registerPatient(payload);
            setRegisterOpen(false);
            await loadData();
            go("patients");
          }}
        />
      )}
    </div>
  );
}

function StatusChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={cx(
        "rounded-full border px-2.5 py-1 text-xs font-medium",
        ok ? "border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]" : "border-[#E2E8F0] bg-[#F4F7FB] text-[#172B45]"
      )}
    >
      {label}
    </span>
  );
}

function Banner({ text, tone = "info" }: { text: string; tone?: "info" | "error" }) {
  return (
    <div
      className={cx(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "error" ? "border-[#14243A] bg-white text-[#172B45]" : "border-[#E2E8F0] bg-white text-[#64748B]"
      )}
    >
      {text}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed border-[#E2E8F0] p-4 text-sm text-[#64748B]">{text}</div>;
}

function StatCard({ label, value, icon, accent }: { label: string; value: number; icon: string; accent?: string }) {
  return (
    <div className={cardClass}>
      <div className="flex items-center justify-between">
        <div className="text-sm text-[#64748B]">{label}</div>
        <span className={accent || "text-[#64748B]"}>
          <Icon d={icon} />
        </span>
      </div>
      <div className="mt-2 text-3xl font-semibold text-[#172B45]">{value}</div>
    </div>
  );
}

function ActionButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-2 text-left text-sm font-medium text-[#172B45] hover:border-[#2563EB] hover:bg-white">
      {label}
    </button>
  );
}

function Distribution({ counts, total }: { counts: Record<TriageLevel, number>; total: number }) {
  return (
    <div className="space-y-3">
      {TRIAGE_LEVELS.map((level) => {
        const count = counts[level];
        const pct = total ? Math.round((count / total) * 100) : 0;
        return (
          <div key={level}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium text-[#172B45]">{level}</span>
              <span className="text-[#64748B]">
                {count} · {pct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#E2E8F0]">
              <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: TRIAGE_BAR[level] }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function QueueTable({
  rows,
  page,
  pageCount,
  total,
  levelFilter,
  statusFilter,
  sortDir,
  onLevel,
  onStatus,
  onSort,
  onPage,
  onRefresh,
  onView,
}: {
  rows: CaseRecord[];
  page: number;
  pageCount: number;
  total: number;
  levelFilter: "all" | TriageLevel;
  statusFilter: "all" | "Pending" | "Assessed" | "Reassessment due";
  sortDir: "desc" | "asc";
  onLevel: (value: "all" | TriageLevel) => void;
  onStatus: (value: "all" | "Pending" | "Assessed" | "Reassessment due") => void;
  onSort: () => void;
  onPage: (value: number) => void;
  onRefresh: () => void;
  onView: (record: CaseRecord) => void;
}) {
  return (
    <section className={cardClass}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold uppercase tracking-wide text-[#64748B]">Live patient queue</h2>
        <select className={controlClass} value={levelFilter} onChange={(e) => onLevel(e.target.value as any)}>
          <option value="all">All categories</option>
          {TRIAGE_LEVELS.map((level) => (
            <option key={level}>{level}</option>
          ))}
        </select>
        <select className={controlClass} value={statusFilter} onChange={(e) => onStatus(e.target.value as any)}>
          <option value="all">All statuses</option>
          <option>Pending</option>
          <option>Assessed</option>
          <option>Reassessment due</option>
        </select>
        <button className={controlClass} onClick={onSort}>
          Arrival {sortDir === "desc" ? "newest" : "oldest"}
        </button>
        <button className={`inline-flex items-center gap-1 ${controlClass}`} onClick={onRefresh}>
          <Icon d={icons.refresh} />
          Refresh
        </button>
      </div>
      {rows.length === 0 ? (
        <Empty text="No patients match the current filters." />
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-2 py-2">Patient ID</th>
                <th className="px-2 py-2">Patient Name</th>
                <th className="px-2 py-2">Age</th>
                <th className="px-2 py-2">Triage Category</th>
                <th className="px-2 py-2">Arrival Time</th>
                <th className="px-2 py-2">Assessment Status</th>
                <th className="px-2 py-2">Last Updated</th>
                <th className="px-2 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((record, index) => {
                const status = assessmentStatus(record);
                const level = record.triage_level;
                return (
                  <tr key={patientId(record, index)} className="border-b border-[#E2E8F0]">
                    <td className="px-2 py-2 font-medium">{patientId(record, index)}</td>
                    <td className="px-2 py-2">{patientName(record)}</td>
                    <td className="px-2 py-2">{parseAge(record) ?? "—"}</td>
                    <td className="px-2 py-2">
                      {level ? (
                        <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", TRIAGE_COLORS[level])}>
                          {level}
                        </span>
                      ) : (
                        <span className="text-[#64748B]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-2 py-2">{formatTime(record.ts)}</td>
                    <td className="px-2 py-2">
                      <span className="rounded-full bg-[#F4F7FB] px-2 py-0.5 text-xs font-medium text-[#172B45]">{status}</span>
                    </td>
                    <td className="px-2 py-2">{formatTime(record.updated_ts ?? record.ts)}</td>
                    <td className="px-2 py-2">
                      <button className="font-medium text-[#2563EB] hover:underline" onClick={() => onView(record)}>
                        View details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between text-sm text-[#64748B]">
        <span>
          {total} record{total === 1 ? "" : "s"}
        </span>
        <div className="flex gap-2">
          <button className="rounded border border-[#E2E8F0] px-2 py-1 disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {pageCount}
          </span>
          <button className="rounded border border-[#E2E8F0] px-2 py-1 disabled:opacity-40" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

function DetailDrawer({ record, onClose, onAssess }: { record: CaseRecord; onClose: () => void; onAssess: () => void }) {
  const status = assessmentStatus(record);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#14243A]/40">
      <div className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#172B45]">{patientId(record, 0)}</h2>
          <button onClick={onClose} className="text-sm text-[#64748B]">
            Close
          </button>
        </div>
        <dl className="space-y-2 text-sm text-[#172B45]">
          <div>Name: {patientName(record)}</div>
          <div>Age: {parseAge(record) ?? "—"}</div>
          <div>
            Category:{" "}
            {record.triage_level ? (
              <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", TRIAGE_COLORS[record.triage_level])}>
                {record.triage_level}
              </span>
            ) : (
              "Unassigned"
            )}
          </div>
          <div>Status: {status}</div>
          <div>Arrival: {formatTime(record.ts)}</div>
          <div>Description: {caseDescription(record) || "—"}</div>
          <div>Reasoning: {record.reasoning || "—"}</div>
        </dl>
        {status === "Pending" && (
          <button className={`mt-4 ${primaryBtn}`} onClick={onAssess}>
            Start assessment
          </button>
        )}
      </div>
    </div>
  );
}

function RegisterModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (payload: { patient_name?: string; age?: number; description?: string }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#14243A]/40 p-4">
      <form
        className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          setError(null);
          try {
            await onSave({
              patient_name: name.trim() || undefined,
              age: age ? Number(age) : undefined,
              description: description.trim() || undefined,
            });
          } catch (err: any) {
            setError(err?.message || "Registration failed");
          } finally {
            setSaving(false);
          }
        }}
      >
        <h2 className="text-lg font-semibold text-[#172B45]">Register Patient</h2>
        <div className="mt-3 space-y-3">
          <input className="w-full rounded-lg border border-[#E2E8F0] p-2.5 text-[#172B45]" placeholder="Patient name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="w-full rounded-lg border border-[#E2E8F0] p-2.5 text-[#172B45]" placeholder="Age" type="number" min="0" value={age} onChange={(e) => setAge(e.target.value)} />
          <textarea className="w-full rounded-lg border border-[#E2E8F0] p-2.5 text-[#172B45]" placeholder="Initial notes" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {error && <div className="mt-2 text-sm text-[#172B45]">Registration failed: {error}</div>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={controlClass} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? "Saving…" : "Register"}
          </button>
        </div>
      </form>
    </div>
  );
}
