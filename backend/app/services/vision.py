import base64
import json
import re
from pathlib import Path

import httpx

from app.config import settings

EXTRACTION_PROMPT = """You are a financial data extraction assistant.

Analyze this bank screenshot or receipt image and extract financial information.

If this image shows one or more TRANSACTIONS (transfers, payments, purchases), return ONLY this JSON:
{
  "type": "transactions",
  "transactions": [
    {
      "amount": <number, positive for credits/deposits into MY account, negative for debits/withdrawals>,
      "description": "<merchant or transaction description>",
      "timestamp": "<ISO 8601 string e.g. 2024-01-15T14:30:00, or date only 2024-01-15, or null if unclear>",
      "status": "<'completed' or 'pending'>",
      "account_number": "<account number or last 4 digits, or null>",
      "currency": "<3-letter ISO code e.g. USD, THB, JPY>",
      "category": "<one of: food, transport, utilities, income, transfer, shopping, healthcare, entertainment, other>"
    }
  ],
  "extraction_confidence": "<high, medium, or low>"
}

If this image shows an ACCOUNT BALANCE summary, return ONLY this JSON:
{
  "type": "account_snapshot",
  "account_name": "<bank or institution name, or null>",
  "account_number": "<account number or last 4 digits, or null>",
  "account_type": "<one of: checking, saving, investment>",
  "balance": <number, the current balance as shown>,
  "currency": "<3-letter ISO code>",
  "timestamp": "<date/time visible on screenshot in ISO 8601, or null>",
  "extraction_confidence": "<high, medium, or low>"
}

Return ONLY valid JSON — no explanation, no markdown, no preamble.
Be conservative: use null for any value you cannot clearly read."""


async def parse_image_with_ollama(file_path: str) -> dict:
    """Send image file to Ollama and return extracted financial data as a dict."""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Image not found: {file_path}")

    image_b64 = base64.b64encode(path.read_bytes()).decode("utf-8")

    payload = {
        "model": settings.ollama_model,
        "prompt": EXTRACTION_PROMPT,
        "images": [image_b64],
        "stream": False,
        "options": {
            "temperature": 0.1,
            "num_predict": 1024,
        },
    }

    async with httpx.AsyncClient(timeout=settings.ollama_timeout_seconds) as client:
        response = await client.post(
            f"{settings.ollama_base_url}/api/generate",
            json=payload,
        )
        response.raise_for_status()

    raw_text = response.json().get("response", "")
    return _extract_json(raw_text)


def _extract_json(raw_text: str) -> dict:
    """Try multiple strategies to extract a JSON object from LLM output."""
    # Strategy 1: direct parse
    try:
        return json.loads(raw_text.strip())
    except json.JSONDecodeError:
        pass

    # Strategy 2: extract from ```json ... ``` block
    match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw_text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass

    # Strategy 3: find the outermost { ... }
    match = re.search(r"\{.*\}", raw_text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass

    # Fallback: return raw for manual review
    return {
        "parse_error": True,
        "raw_response": raw_text,
        "extraction_confidence": "low",
    }


async def check_ollama_health() -> dict:
    """Check whether Ollama is running and the configured model is available."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{settings.ollama_base_url}/api/tags")
            if response.status_code == 200:
                models = [m["name"] for m in response.json().get("models", [])]
                available = any(settings.ollama_model in m for m in models)
                return {
                    "status": "ok",
                    "model": settings.ollama_model,
                    "available": available,
                    "installed_models": models,
                }
    except Exception:
        pass

    return {
        "status": "unreachable",
        "model": settings.ollama_model,
        "available": False,
        "installed_models": [],
    }
