from __future__ import annotations
from typing import Optional, Dict, Any
from pathlib import Path
import logging, os, re

from dotenv import load_dotenv
from openai import OpenAI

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
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        timeout: int = 20,
        base_url: Optional[str] = None,
    ):
        self.api_key = api_key or os.getenv("OPENAI_API_KEY", "")
        self.model = (
            model
            or os.getenv("OPENAI_MODEL")
            or os.getenv("TRIAGE_LLM_MODEL")
            or "gpt-4o-mini"
        )
        self.timeout = timeout
        self.base_url = base_url or os.getenv("OPENAI_BASE_URL") or None

        client_kwargs: Dict[str, Any] = {"timeout": self.timeout}
        if self.api_key:
            client_kwargs["api_key"] = self.api_key
        if self.base_url:
            client_kwargs["base_url"] = self.base_url
        self.client = OpenAI(**client_kwargs) if self.api_key else None

    def is_alive(self) -> bool:
        return bool(self.api_key and self.client)

    def safe_reason(self, label: str, description: str, vitals: Dict[str, Any]) -> Optional[str]:
        """
        Ask OpenAI for ONE concise sentence (≤22 words) explaining the chosen label.
        Returns None if OpenAI is unavailable or any error occurs.
        """
        if not self.is_alive():
            logger.warning("OPENAI_API_KEY is not set; skipping LLM reason")
            return None

        prompt = f"""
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

        try:
            resp = self.client.chat.completions.create(
                model=self.model,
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
        except Exception as e:
            logger.warning("LLMClient.safe_reason failed: %s", e)
            return None
