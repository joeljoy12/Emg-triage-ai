# server/app.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import sys, pathlib
import requests
from typing import List
from datetime import datetime




# Make sure 'scripts' is on path BEFORE importing
sys.path.append(str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
from scripts.start_engine import start_triage  # noqa: E402

from server.llm_client import LLMClient  # noqa: E402

app = FastAPI(title="Emergency Triage (Offline)")
llm = LLMClient()  # default backend = ollama; set LLM_BACKEND=openai to use OpenAI

# CORS (for local UI)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],    # tighten for prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------ models ------------------
class Vitals(BaseModel):
    resp_rate: Optional[float] = None
    pulse: Optional[str] = None
    cap_refill: Optional[str | float] = None

class TriageIn(BaseModel):
    description: str
    vitals: Optional[Vitals] = None
    patient_name: Optional[str] = None
    age: Optional[int] = None
    case_id: Optional[int] = None

class PatientIn(BaseModel):
    description: Optional[str] = None
    patient_name: Optional[str] = None
    age: Optional[int] = None

# ------------------ demo actions ------------------
ACTIONS = {
    "Immediate": [
        "Open and maintain airway",
        "Control major external bleeding",
        "Position for breathing",
        "Prepare rapid transport",
        "Reassess every 2–3 minutes",
    ],
    "Delayed": [
        "Immobilize injured limb",
        "Cold pack if swelling",
        "Reassess every 10–15 minutes",
        "Prepare for transport when possible",
    ],
    "Minor": [
        "Clean minor wounds with clean water",
        "Apply clean dressing",
        "Provide reassurance",
        "Advise self-care and recheck if worse",
    ],
    "Expectant": [
        "Prioritize comfort and dignity",
        "Monitor for return of breathing",
        "Allocate resources to salvageable patients",
        "Reassess periodically if safe",
    ],
}

@app.get("/health")
def health():
    return {
        "ok": True,
        "offline": llm.backend != "openai",
        "llm": llm.backend,
        "llm_ready": llm.is_alive(),
    }

# Store last N cases in memory
RECENT_CASES: List[dict] = []
NEXT_CASE_ID = 1


def _next_case_id() -> int:
    global NEXT_CASE_ID
    case_id = NEXT_CASE_ID
    NEXT_CASE_ID += 1
    return case_id


def _remember(record: dict) -> dict:
    RECENT_CASES.insert(0, record)
    if len(RECENT_CASES) > 20:
        RECENT_CASES.pop()
    return record

# ------------------ main triage endpoint ------------------
# ------------------ main triage endpoint ------------------
@app.post("/triage")
def triage(inp: TriageIn):
    v = inp.vitals or Vitals()

    label = start_triage(inp.description, v.resp_rate, v.pulse, v.cap_refill)

    # reason (rule or LLM)
    d = (inp.description or "").lower().strip()
    cap_str = str(v.cap_refill).strip().lower() if v.cap_refill is not None else ""
    why = (
        "no breathing + no pulse"
        if (("no breathing" in d or "not breathing" in d or (v.resp_rate == 0))
            and (v.pulse or "").lower() in {"none", "absent"})
        else "RR > 30" if (v.resp_rate is not None and v.resp_rate > 30)
        else "capillary refill > 2s" if (
            (cap_str.startswith(">") and cap_str[1:].replace(".","",1).isdigit() and float(cap_str[1:]) >= 2)
            or (cap_str.replace(".","",1).isdigit() and float(cap_str) > 2)
        )
        else "poor perfusion / mental status" if (
            (v.pulse or "").lower() in {"weak", "none", "absent"}
            or any(k in d for k in ["unresponsive", "cannot follow commands", "unconscious"])
        )
        else "ambulatory" if any(k in d for k in [
            "walking", "ambulatory", "moving independently", "walking unaided"
        ])
        else "default"
    )

    # build vitals dict and ask the selected LLM for a short reason
    vitals_dict = {
        "resp_rate": v.resp_rate,
        "pulse": v.pulse,
        "cap_refill": v.cap_refill,
    }
    llm_reason = llm.safe_reason(label, inp.description, vitals_dict)  # None if the LLM backend is down
    reason_text = llm_reason or f" {why}."            # fallback to rule reason

    # NEW: confidence from rule signal strength
    conf = confidence_from_rule(why, v)

    case_id = inp.case_id or _next_case_id()
    result = {
        "id": case_id,
        "patient_id": f"CASE-{str(case_id).zfill(4)}",
        "patient_name": (inp.patient_name or "").strip() or "Anonymous",
        "age": inp.age,
        "description": inp.description,
        "triage_level": label,
        "actions": ACTIONS[label],
        "reasoning": reason_text,
        "disclaimer": "Support tool only; not a substitute for professional medical judgment.",
        "confidence": conf,
        "status": "assessed",
        "ts": datetime.utcnow().isoformat(),
        "updated_ts": datetime.utcnow().isoformat(),
        "raw": inp.dict(),
    }

    if inp.case_id:
        RECENT_CASES[:] = [record for record in RECENT_CASES if record.get("id") != inp.case_id]
    return _remember(result)


@app.post("/patients")
def register_patient(inp: PatientIn):
    case_id = _next_case_id()
    now = datetime.utcnow().isoformat()
    record = {
        "id": case_id,
        "patient_id": f"CASE-{str(case_id).zfill(4)}",
        "patient_name": (inp.patient_name or "").strip() or "Anonymous",
        "age": inp.age,
        "description": inp.description or "",
        "triage_level": None,
        "status": "pending",
        "ts": now,
        "updated_ts": now,
    }
    return _remember(record)


# ------------------ list recent cases ------------------
@app.get("/cases")
def get_cases():
    return RECENT_CASES



# ------------------ helper: confidence scoring (not used yet) ------------------
def confidence_from_rule(why: str, v) -> float:
    base = 0.7
    if "no breathing + no pulse" in why: base = 0.98
    elif "RR > 30" in why:               base = 0.92
    elif "capillary refill > 2s" in why: base = 0.88
    elif "poor perfusion / mental status" in why: base = 0.84
    elif "ambulatory" in why:            base = 0.9

    # small penalties for missing vitals
    if v.resp_rate is None: base -= 0.03
    if not v.pulse:         base -= 0.03
    if v.cap_refill is None:base -= 0.02

    return max(0.5, min(0.99, base))

