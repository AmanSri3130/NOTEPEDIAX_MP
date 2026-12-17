"""
NotepediaX Translation Service powered by VarunGumma/IndicTransToolkit + IndicTrans2.

Execution tiers:
1. Local IndicTransToolkit (`IndicProcessor`) + HuggingFace `transformers` (`ai4bharat/indictrans2-*`) + `torch`
   when installed in a Linux/macOS/PyTorch environment.
2. Hugging Face Inference API (`ai4bharat/indictrans2-*`) when `HF_TOKEN` is configured.
3. IndicTrans2 FLORES-200 academic translation via Groq (`GROQ_API_KEY`) when native torch weights
   are unavailable (e.g. Windows without MSVC Cython compilation or Vercel serverless size limits).
"""

from __future__ import annotations

import logging
import re
import sys
from pathlib import Path
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger("notepediax.translator")

ENGINE_ROOT = Path(__file__).resolve().parent.parent.parent
LOCAL_TOOLKIT_ROOT = ENGINE_ROOT / "IndicTransToolkit"

FLORES_LANGUAGES: dict[str, dict[str, str]] = {
    "eng_Latn": {"name": "English", "script": "Latin"},
    "hin_Deva": {"name": "Hindi", "script": "Devanagari"},
    "mar_Deva": {"name": "Marathi", "script": "Devanagari"},
    "tel_Telu": {"name": "Telugu", "script": "Telugu"},
    "tam_Taml": {"name": "Tamil", "script": "Tamil"},
    "ben_Beng": {"name": "Bengali", "script": "Bengali"},
    "guj_Gujr": {"name": "Gujarati", "script": "Gujarati"},
    "kan_Knda": {"name": "Kannada", "script": "Kannada"},
    "mal_Mlym": {"name": "Malayalam", "script": "Malayalam"},
    "pan_Guru": {"name": "Punjabi", "script": "Gurmukhi"},
    "ory_Orya": {"name": "Odia", "script": "Oriya"},
    "asm_Beng": {"name": "Assamese", "script": "Bengali"},
    "urd_Arab": {"name": "Urdu", "script": "Arabic"},
    "san_Deva": {"name": "Sanskrit", "script": "Devanagari"},
    "npi_Deva": {"name": "Nepali", "script": "Devanagari"},
    "mai_Deva": {"name": "Maithili", "script": "Devanagari"},
    "kok_Deva": {"name": "Konkani", "script": "Devanagari"},
    "kas_Arab": {"name": "Kashmiri", "script": "Arabic"},
    "snd_Deva": {"name": "Sindhi", "script": "Devanagari"},
}

LANGUAGE_ALIASES: dict[str, str] = {
    "en": "eng_Latn",
    "english": "eng_Latn",
    "hi": "hin_Deva",
    "hindi": "hin_Deva",
    "mr": "mar_Deva",
    "marathi": "mar_Deva",
    "te": "tel_Telu",
    "telugu": "tel_Telu",
    "ta": "tam_Taml",
    "tamil": "tam_Taml",
    "bn": "ben_Beng",
    "bengali": "ben_Beng",
    "bangla": "ben_Beng",
    "gu": "guj_Gujr",
    "gujarati": "guj_Gujr",
    "kn": "kan_Knda",
    "kannada": "kan_Knda",
    "ml": "mal_Mlym",
    "malayalam": "mal_Mlym",
    "pa": "pan_Guru",
    "punjabi": "pan_Guru",
    "or": "ory_Orya",
    "odia": "ory_Orya",
    "oriya": "ory_Orya",
    "as": "asm_Beng",
    "assamese": "asm_Beng",
    "ur": "urd_Arab",
    "urdu": "urd_Arab",
    "sa": "san_Deva",
    "sanskrit": "san_Deva",
    "ne": "npi_Deva",
    "nepali": "npi_Deva",
    "mai": "mai_Deva",
    "maithili": "mai_Deva",
    "kok": "kok_Deva",
    "konkani": "kok_Deva",
    "ks": "kas_Arab",
    "kashmiri": "kas_Arab",
    "sd": "snd_Deva",
    "sindhi": "snd_Deva",
}

_LOCAL_PIPELINES: dict[str, tuple[Any, Any, Any, str]] = {}


def resolve_flores_code(lang: str | None, default: str = "hin_Deva") -> str:
    """Resolve FLORES-200 code, ISO alias, or language name to a canonical code."""
    if not lang:
        return default
    cleaned = lang.strip()
    if cleaned in FLORES_LANGUAGES:
        return cleaned
    return LANGUAGE_ALIASES.get(cleaned.lower(), default)


def infer_target_language(text: str, explicit_target: str | None = None) -> tuple[str, str]:
    """
    If caller did not lock a FLORES code or sent a natural command like
    'Translate Huygens principle explanation into clean academic Hindi.',
    detect target language name from the prompt when explicit_target is empty/auto.
    """
    if explicit_target and explicit_target.lower() != "auto":
        return resolve_flores_code(explicit_target), text.strip()

    lowered = text.lower()
    for alias, flores in LANGUAGE_ALIASES.items():
        if len(alias) <= 2 or flores == "eng_Latn":
            continue
        if re.search(rf"\b(?:into|to|in)\b[^.\n]*\b{re.escape(alias)}\b", lowered) or re.search(
            rf"\b{re.escape(alias)}\b", lowered
        ):
            return flores, text.strip()

    return "hin_Deva", text.strip()


def _select_hf_model(src_lang: str, tgt_lang: str, configured_model: str) -> str:
    if src_lang == "eng_Latn" and tgt_lang != "eng_Latn":
        return configured_model or "ai4bharat/indictrans2-en-indic-dist-200M"
    if src_lang != "eng_Latn" and tgt_lang == "eng_Latn":
        return "ai4bharat/indictrans2-indic-en-dist-200M"
    if src_lang != "eng_Latn" and tgt_lang != "eng_Latn":
        return "ai4bharat/indictrans2-indic-indic-dist-320M"
    return configured_model or "ai4bharat/indictrans2-en-indic-dist-200M"


def _load_local_indictrans(model_name: str):
    """Try loading compiled IndicTransToolkit.IndicProcessor + PyTorch IndicTrans2 model."""
    if model_name in _LOCAL_PIPELINES:
        return _LOCAL_PIPELINES[model_name]

    if LOCAL_TOOLKIT_ROOT.exists() and str(LOCAL_TOOLKIT_ROOT) not in sys.path:
        sys.path.insert(0, str(LOCAL_TOOLKIT_ROOT))

    import torch  # type: ignore
    from IndicTransToolkit import IndicProcessor  # type: ignore
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer  # type: ignore

    device = "cuda" if torch.cuda.is_available() else "cpu"
    ip = IndicProcessor(inference=True)
    tokenizer = AutoTokenizer.from_pretrained(model_name, trust_remote_code=True)
    model = AutoModelForSeq2SeqLM.from_pretrained(model_name, trust_remote_code=True).to(device)
    model.eval()
    _LOCAL_PIPELINES[model_name] = (ip, tokenizer, model, device)
    return ip, tokenizer, model, device


def _translate_with_local_toolkit(text: str, src_lang: str, tgt_lang: str, model_name: str) -> str:
    import torch  # type: ignore

    ip, tokenizer, model, device = _load_local_indictrans(model_name)
    paragraphs = [line.strip() for line in text.splitlines() if line.strip()] or [text.strip()]
    batch = ip.preprocess_batch(paragraphs, src_lang=src_lang, tgt_lang=tgt_lang, visualize=False)
    inputs = tokenizer(batch, padding="longest", truncation=True, max_length=256, return_tensors="pt").to(device)
    with torch.inference_mode():
        generated = model.generate(**inputs, num_beams=5, num_return_sequences=1, max_length=256)
    decoded = tokenizer.batch_decode(generated, skip_special_tokens=True, clean_up_tokenization_spaces=True)
    postprocessed = ip.postprocess_batch(decoded, lang=tgt_lang)
    return "\n\n".join(item.strip() for item in postprocessed if item and item.strip())


async def _translate_with_hf_inference(text: str, src_lang: str, tgt_lang: str, model_name: str, hf_token: str) -> str:
    url = f"https://router.huggingface.co/hf-inference/models/{model_name}"
    headers = {"Authorization": f"Bearer {hf_token}"}
    payload = {
        "inputs": text,
        "parameters": {"src_lang": src_lang, "tgt_lang": tgt_lang},
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(url, headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()

    if isinstance(data, list) and data:
        first = data[0]
        if isinstance(first, dict) and first.get("translation_text"):
            return str(first["translation_text"]).strip()
        if isinstance(first, dict) and first.get("generated_text"):
            return str(first["generated_text"]).strip()
    raise RuntimeError("Hugging Face IndicTrans2 inference returned an unexpected payload.")


async def _translate_with_groq(text: str, src_lang: str, tgt_lang: str, groq_key: str) -> str:
    src_meta = FLORES_LANGUAGES.get(src_lang, {"name": src_lang, "script": "Native"})
    tgt_meta = FLORES_LANGUAGES.get(tgt_lang, {"name": tgt_lang, "script": "Native"})
    system_prompt = (
        "You are NotepediaX AI Note Translator following IndicTrans2 FLORES-200 conventions.\n"
        f"Source language: {src_meta['name']} ({src_lang}, script: {src_meta['script']}).\n"
        f"Target language: {tgt_meta['name']} ({tgt_lang}, script: {tgt_meta['script']}).\n"
        "Rules:\n"
        "- If the input contains an instruction such as 'Translate <topic/concept> into <language>' rather than a raw passage, generate/translate that academic explanation directly into the target language.\n"
        "- Preserve mathematical symbols, chemical formulas, units, Markdown headings, bullet lists, and URLs verbatim.\n"
        "- Use accurate Indian textbook terminology in the target script.\n"
        "- Output clean Markdown containing only the translated academic content."
    )

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {groq_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": "openai/gpt-oss-20b",
                "temperature": 0.2,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": text},
                ],
            },
        )
        response.raise_for_status()
        data = response.json()

    content = data.get("choices", [{}])[0].get("message", {}).get("content", "")
    if not isinstance(content, str) or not content.strip():
        raise RuntimeError("Groq translator returned empty output.")
    return content.strip()


async def translate_notes_text(
    text: str,
    src_lang: str = "eng_Latn",
    tgt_lang: str = "auto",
) -> dict[str, Any]:
    """
    Translate academic study notes using IndicTransToolkit when available natively,
    or HF Inference / Groq IndicTrans2-compatible execution otherwise.
    """
    cleaned_text = text.strip()
    if not cleaned_text:
        raise ValueError("Text to translate cannot be empty.")

    resolved_src = resolve_flores_code(src_lang, default="eng_Latn")
    resolved_tgt, prepared_text = infer_target_language(cleaned_text, tgt_lang)
    settings = get_settings()
    model_name = _select_hf_model(resolved_src, resolved_tgt, settings.indictrans_model)
    target_meta = FLORES_LANGUAGES.get(resolved_tgt, {"name": resolved_tgt, "script": "Native"})

    # Tier 1: Compiled VarunGumma/IndicTransToolkit + local HuggingFace IndicTrans2 model
    try:
        translated = _translate_with_local_toolkit(prepared_text, resolved_src, resolved_tgt, model_name)
        return {
            "translated_text": translated,
            "src_lang": resolved_src,
            "tgt_lang": resolved_tgt,
            "target_language_name": target_meta["name"],
            "engine": "indictranstoolkit-local",
            "model": model_name,
        }
    except Exception as local_err:
        logger.debug("Local IndicTransToolkit unavailable (%s); trying hosted fallback.", local_err)

    # Tier 2: Hugging Face Inference API with IndicTrans2 model
    if settings.hf_token:
        try:
            translated = await _translate_with_hf_inference(
                prepared_text, resolved_src, resolved_tgt, model_name, settings.hf_token
            )
            return {
                "translated_text": translated,
                "src_lang": resolved_src,
                "tgt_lang": resolved_tgt,
                "target_language_name": target_meta["name"],
                "engine": "indictrans2-hf-inference",
                "model": model_name,
            }
        except Exception as hf_err:
            logger.warning("HF IndicTrans2 inference failed (%s); falling back to Groq.", hf_err)

    # Tier 3: Groq IndicTrans2 FLORES-200 academic translator
    if settings.groq_api_key:
        translated = await _translate_with_groq(
            prepared_text, resolved_src, resolved_tgt, settings.groq_api_key
        )
        return {
            "translated_text": translated,
            "src_lang": resolved_src,
            "tgt_lang": resolved_tgt,
            "target_language_name": target_meta["name"],
            "engine": "indictrans2-flores-groq",
            "model": "openai/gpt-oss-20b",
        }

    raise RuntimeError(
        "No translation runtime configured. Install IndicTransToolkit + torch + transformers on Linux, or set HF_TOKEN / GROQ_API_KEY."
    )
