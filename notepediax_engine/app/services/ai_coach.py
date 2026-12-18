"""
NotepediaX Engine — Groq AI Adaptive Coach
=========================================
Uses Groq LLM (when GROQ_API_KEY is configured) to generate personalized
study coaching insights and enrich Next Best Action recommendations.
Falls back cleanly to deterministic recommendations if unconfigured or offline.
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger("notepediax.ai_coach")

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_MODEL = "llama-3.1-8b-instant"


async def enrich_recommendations_with_ai(
    profile: dict[str, Any],
    learner_state: dict[str, Any],
    recommendations: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], str | None]:
    """
    Enrich ranked recommendations with Groq AI coaching reasons and a concise
    overall study strategy summary. Returns (recommendations, ai_summary).
    """
    api_key = get_settings().groq_api_key.strip()
    if not api_key or not recommendations:
        return recommendations, None

    top_items = recommendations[:5]
    exam_target = profile.get("exam_target", "JEE_MAIN")
    academic_level = profile.get("academic_level", "class_12")
    daily_minutes = profile.get("daily_available_minutes", 60)
    mastery = learner_state.get("topic_mastery", {})

    prompt_payload = {
        "exam_target": exam_target,
        "academic_level": academic_level,
        "daily_available_minutes": daily_minutes,
        "current_mastery": mastery,
        "top_recommendations": [
            {
                "topic_id": r.get("topic_id"),
                "activity_type": r.get("activity_type"),
                "title": r.get("title"),
                "fit_score": r.get("final_score"),
            }
            for r in top_items
        ],
    }

    system_msg = (
        "You are NotepediaX Adaptive AI Coach for Indian students (JEE, NEET, CBSE, ICSE). "
        "Given the student's profile, mastery, and top ranked activities, return ONLY valid JSON "
        'with keys: "summary" (1 concise motivating sentence <= 25 words) and '
        '"reasons" (object mapping each topic_id to a 1-sentence personalized study tip <= 20 words).'
    )

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                GROQ_CHAT_URL,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": DEFAULT_MODEL,
                    "temperature": 0.3,
                    "max_tokens": 350,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": json.dumps(prompt_payload)},
                    ],
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)

            ai_summary = parsed.get("summary")
            ai_reasons = parsed.get("reasons") or {}

            for rec in recommendations:
                tip = ai_reasons.get(rec.get("topic_id"))
                if isinstance(tip, str) and tip.strip():
                    rec["recommendation_reason"] = tip.strip()

            return recommendations, ai_summary if isinstance(ai_summary, str) else None
    except Exception as exc:
        logger.warning("Groq AI coach fallback triggered: %s", exc)
        return recommendations, None
