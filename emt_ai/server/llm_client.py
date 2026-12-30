from __future__ import annotations
from typing import Optional, Dict, Any
from pathlib import Path
import logging, os, re

import requests
from dotenv import load_dotenv

logger = logging.getLogger(__name__)

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def _clean_reason_text(raw: str) -> str:
    """
    Normalize the LLM output to a single, clean sentence:
    - Strip JSON/markdown/braces/quotes/labels
    - Keep only the first sentence-like span
    - Ensure trailing period
    """
    if not raw:
        return ""

    text = raw.strip()

    # Remove common prefixes/labels
    text = re.sub(r'^\s*(reason|explanation)\s*[:\-]\s*', '', text, flags=re.I)

    # If it looks like JSON, drop braces and keys
    text = re.sub(r'^[\[\{]\s*', '', text)
    text = re.sub(r'[\]\}]\s*$', '', text)
    text = re.sub(r'"reason"\s*:\s*', '', text, flags=re.I)
    text = text.strip().strip('"').strip("'").strip()

    # Remove code fences / backticks / markdown bullets
    text = re.sub(r'`{1,3}', '', text)
    text = re.sub(r'^\s*[-*•]\s*', '', text)

    # Grab the first sentence-like chunk (end with . ! ?)
    m = re.search(r'([^.!?]{6,250}[.!?])', text)
    if m:
        text = m.group(1).strip()
    else:
        text = " ".join(text.split())[:220]

    if text and text[-1] not in ".!?":
        text += "."

    return text


class LLMClient:
    SYS_PROMPT = (
        "You are an emergency triage assistant. Follow START and WHO Basic Emergency Care scope. "
        "NO medications. NO invasive procedures. Keep to layperson first-aid reasoning. "
        "Return only ONE short explanatory sentence. "
    )

    def __init__(
        self,
        backend: Optional[str] = None,
        timeout: Optional[int] = None,
    ):
        self.backend = (backend or os.getenv("LLM_BACKEND") or "ollama").strip().lower()
        if self.backend not in {"ollama", "openai"}:
            logger.warning("Unknown LLM_BACKEND=%s; using ollama", self.backend)
            self.backend = "ollama"

        self.timeout = timeout or (20 if self.backend == "openai" else 12)

        # Ollama (default, local)
        self.ollama_base_url = (os.getenv("OLLAMA_BASE_URL") or "http://127.0.0.1:11434").rstrip("/")
        self.ollama_model = os.getenv("OLLAMA_MODEL") or os.getenv("TRIAGE_LLM_MODEL") or "llama3.2:latest"

        # OpenAI (optional)
        self.openai_api_key = os.getenv("OPENAI_API_KEY", "")
        self.openai_model = os.getenv("OPENAI_MODEL") or "gpt-4o-mini"
        self.openai_base_url = os.getenv("OPENAI_BASE_URL") or None
        self.openai_client = None
        if self.backend == "openai" and self.openai_api_key:
            from openai import OpenAI

            client_kwargs: Dict[str, Any] = {
                "api_key": self.openai_api_key,
                "timeout": self.timeout,
            }
            if self.openai_base_url:
                client_kwargs["base_url"] = self.openai_base_url
            self.openai_client = OpenAI(**client_kwargs)

    @property
    def model(self) -> str:
        return self.openai_model if self.backend == "openai" else self.ollama_model

    def is_alive(self) -> bool:
        if self.backend == "openai":
            return bool(self.openai_api_key and self.openai_client)
        try:
            r = requests.get(f"{self.ollama_base_url}/api/tags", timeout=1)
            return r.status_code == 200
        except Exception:
            return False

    def _reason_prompt(self, label: str, description: str, vitals: Dict[str, Any]) -> str:
        return f"""
You are an emergency triage assistant. Use START triage and WHO Basic Emergency Care scope.
Answer with ONE short, plain-English sentence (≤22 words) that explains WHY the chosen triage label fits.
Do NOT output JSON, lists, bullets, or labels. Do NOT start with "Reason:".
No meds, no invasive procedures, no speculation.

Style:
- Start with the clinical signal, then the implication.
- Prefer numbers where available (e.g., "RR 34/min (>30)").
- Do not mention “rules” or “START”, just the clinical logic.

Examples (format you must imitate — one sentence only):
Immediate → RR 34/min (>30) indicates respiratory compromise; prioritize immediate care.
Expectant → Apnea with no pulse indicates non-survivable status; allocate resources to salvageable patients.
Minor → Ambulatory with stable vitals suggests minor injuries suitable for delayed treatment.
Delayed → Stable vitals and following commands indicate delayed priority.

Now write exactly one sentence:

Label: {label}
Description: {description}
Vitals: {vitals}
""".strip()

    def _ollama_reason(self, prompt: str) -> Optional[str]:
        payload = {
            "model": self.ollama_model,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": 0.2,
                "top_p": 0.9,
                "repeat_penalty": 1.05,
                "num_predict": 64,
                "stop": ["\n\n", "Label:", "Description:", "Vitals:", "Reason:", "Examples:"],
            },
        }
        r = requests.post(f"{self.ollama_base_url}/api/generate", json=payload, timeout=self.timeout)
        r.raise_for_status()
        raw = (r.json().get("response") or "").strip()
        cleaned = _clean_reason_text(raw)
        return cleaned or None

    def _openai_reason(self, prompt: str) -> Optional[str]:
        resp = self.openai_client.chat.completions.create(
            model=self.openai_model,
            messages=[
                {"role": "system", "content": self.SYS_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
            max_tokens=64,
        )
        raw = (resp.choices[0].message.content or "").strip()
        cleaned = _clean_reason_text(raw)
        return cleaned or None

    def safe_reason(self, label: str, description: str, vitals: Dict[str, Any]) -> Optional[str]:
        """
        Ask the selected LLM for ONE concise sentence (≤22 words) explaining the chosen label.
        Default backend is Ollama. OpenAI is used only when LLM_BACKEND=openai.
        Returns None if the selected backend is unavailable or any error occurs.
        """
        if not self.is_alive():
            if self.backend == "openai":
                logger.warning("OpenAI is selected but OPENAI_API_KEY is missing; skipping LLM reason")
            else:
                logger.warning("Ollama is unavailable; skipping LLM reason")
            return None

        prompt = self._reason_prompt(label, description, vitals)
        try:
            if self.backend == "openai":
                return self._openai_reason(prompt)
            return self._ollama_reason(prompt)
        except Exception as e:
            logger.warning("LLMClient.safe_reason failed: %s", e)
            return None
