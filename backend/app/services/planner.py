"""Personal study plans: a deterministic rule-based generator and an AI generator."""

from __future__ import annotations

import math
import uuid
from datetime import UTC, date, datetime

from . import ai

SKILLS = ["listening", "reading", "writing", "speaking"]
LINKS = {
    "listening": "/listening", "reading": "/reading", "writing": "/writing", "speaking": "/speaking",
    "vocabulary": "/flashcards", "review": "/progress", "mock": "/mock-exams", "tutor": "/tutor",
}
TASK_SKILLS = {"listening", "reading", "writing", "speaking", "vocabulary", "review"}

TEMPLATES = {
    "listening": [
        ("Listening: полный тест", "Пройдите один тест Listening в режиме экзамена и разберите все ошибки по скрипту."),
        ("Listening: Part 3-4", "Сфокусируйтесь на частях 3 и 4: перед прослушиванием подчеркните ключевые слова в вопросах."),
        ("Listening: разбор ошибок", "Перепрослушайте фрагменты, где ошиблись, и выпишите незнакомые слова в словарь."),
    ],
    "reading": [
        ("Reading: полный тест", "Пройдите тест Reading за 60 минут, не больше 20 минут на текст."),
        ("Reading: True/False/Not Given", "Отработайте вопросы TFNG и YNNG: для каждого ответа найдите подтверждающую фразу в тексте."),
        ("Reading: Matching headings", "Тренируйте поиск главной мысли абзаца: читайте первое и последнее предложения."),
    ],
    "writing": [
        ("Writing Task 2: эссе", "Напишите эссе за 40 минут, получите оценку ИИ и перепишите самый слабый абзац."),
        ("Writing Task 1: отчёт или письмо", "Напишите Task 1 за 20 минут; обязательно сделайте обзор главных тенденций (overview)."),
        ("Writing: работа над ошибками", "Перечитайте последнюю проверку и исправьте повторяющиеся грамматические ошибки."),
    ],
    "speaking": [
        ("Speaking: полная симуляция", "Пройдите все три части Speaking и посмотрите, на каком критерии теряете баллы."),
        ("Speaking: Part 2 монолог", "Потренируйте монолог на 2 минуты: минута на план, затем говорите без пауз."),
        ("Speaking: Part 3 дискуссия", "Отвечайте развёрнуто: мнение, причина, пример, вывод."),
    ],
    "vocabulary": [("Словарь: карточки", "Повторите карточки из словаря и добавьте 10 новых слов по теме недели.")],
    "review": [("Обзор недели", "Посмотрите прогресс, отметьте слабые места и скорректируйте план следующей недели.")],
}
FOCUS_RU = {"listening": "Listening", "reading": "Reading", "writing": "Writing", "speaking": "Speaking"}


def weeks_until(exam_date: date | None, today: date | None = None) -> int:
    if exam_date is None:
        return 4
    today = today or datetime.now(UTC).date()
    return max(1, min(12, math.ceil(max(1, (exam_date - today).days) / 7)))


def _task(day: int, skill: str, title: str, description: str, minutes: int) -> dict:
    return {"id": uuid.uuid4().hex[:12], "day": day, "skill": skill, "title": title, "description": description,
            "minutes": int(minutes), "link": LINKS.get(skill), "done": False}


def rule_plan(*, target_band: float, exam_date: date | None, exam_type: str, hours_per_week: float, focus_skills: list[str], skill_bands: dict) -> dict:
    n_weeks = weeks_until(exam_date)
    minutes = max(60, int(hours_per_week * 60))
    focus = [s for s in focus_skills if s in SKILLS]
    # skills below target (or never practised) also get extra weight
    weak = [s for s in SKILLS if skill_bands.get(s) is None or skill_bands[s] < target_band]
    weights = {s: 1 + (1.5 if s in focus else 0) + (0.5 if s in weak else 0) for s in SKILLS}
    days = 6 if minutes >= 300 else 5 if minutes >= 180 else 4 if minutes >= 120 else 3
    session = max(20, round(minutes / days / 5) * 5)
    weeks = []
    for w in range(1, n_weeks + 1):
        order = sorted(SKILLS, key=lambda s: (-weights[s], SKILLS.index(s)))
        # every skill once (strongest weight first), extra slots go to the heaviest skills
        slots = order[: days - 1]
        extra = [s for s in order if weights[s] > 1.4] or order
        i = 0
        while len(slots) < days - 1:
            slots.append(extra[(i + w - 1) % len(extra)])
            i += 1
        tasks = []
        for i, skill in enumerate(slots):
            title, desc = TEMPLATES[skill][(w + slots[:i].count(skill)) % len(TEMPLATES[skill])]
            tasks.append(_task(i + 1, skill, title, desc, session))
        tasks.append(_task(days, "vocabulary", *TEMPLATES["vocabulary"][0], max(15, session // 2)))
        last_week = w == n_weeks
        if w % 2 == 0 or last_week:
            tasks.append(_task(days, "review", *TEMPLATES["review"][0], 20))
        top = [FOCUS_RU[s] for s in order[:2]]
        focus_title = "Пробный экзамен и повторение" if last_week and n_weeks > 1 else f"Акцент: {' и '.join(top)}"
        if last_week and n_weeks > 1:
            tasks[0] = {**_task(1, "review", "Пробный экзамен", "Пройдите полный пробный экзамен в режиме реального времени.", 170), "link": LINKS["mock"]}
        goals = [f"Выполнить {len(tasks)} занятий (около {sum(t['minutes'] for t in tasks) // 60} ч)", f"Подтянуть {top[0]} ближе к цели {target_band:g}"]
        weeks.append({"week": w, "focus": focus_title, "goals": goals, "tasks": tasks})
    module = "Academic" if exam_type == "academic" else "General Training"
    summary = (
        f"План на {n_weeks} нед. для IELTS {module} с целью {target_band:g}: около {hours_per_week:g} ч в неделю, "
        f"{days} учебных дней. Больше времени отведено на {', '.join(FOCUS_RU[s] for s in sorted(SKILLS, key=lambda s: -weights[s])[:2])}."
    )
    tips = [
        "Занимайтесь в одно и то же время: регулярность важнее длинных занятий.",
        "После каждой проверки Writing выписывайте 2-3 повторяющиеся ошибки и следите за ними в следующем эссе.",
        "Для Listening и Reading всегда разбирайте ошибки: так растёт балл, а не только опыт.",
        "Добавляйте новые слова в словарь сразу при встрече в тексте и повторяйте карточки каждый день по 10 минут.",
    ]
    return {"summary": summary, "weeks": weeks, "tips": tips, "model": None}


async def ai_plan(*, user_id: uuid.UUID, target_band: float, exam_date: date | None, exam_type: str, hours_per_week: float,
                  focus_skills: list[str], skill_bands: dict, native_language: str | None) -> tuple[dict, str]:
    n_weeks = weeks_until(exam_date)
    system = (
        "You are an expert IELTS teacher creating a personal weekly study plan for a self-study platform. "
        "The platform has these sections (use these exact skill values): listening, reading, writing, speaking, "
        "vocabulary (flashcards), review (self-review or a full mock exam). Write all text in Russian. "
        "Return ONLY JSON: {\"summary\": \"2-3 sentences\", \"weeks\": [{\"week\": 1, \"focus\": \"short title\", "
        "\"goals\": [\"...\"], \"tasks\": [{\"day\": 1-7, \"skill\": \"...\", \"title\": \"...\", \"description\": "
        "\"concrete instructions\", \"minutes\": number}]}], \"tips\": [\"...\"]}. "
        f"Create exactly {n_weeks} weeks. Keep the total minutes per week close to the student's budget. "
        "Put more time into focus skills and skills furthest below the target. Include a full mock exam in the final week if there is more than one week."
    )
    bands = ", ".join(f"{s}: {skill_bands.get(s) if skill_bands.get(s) is not None else 'not tested yet'}" for s in SKILLS)
    user_msg = (
        f"Module: IELTS {exam_type}. Target band: {target_band}. Exam date: {exam_date or 'not set'} (today {datetime.now(UTC).date()}).\n"
        f"Study time: {hours_per_week} hours per week. Focus skills: {', '.join(focus_skills) or 'none chosen'}.\n"
        f"Latest estimated bands on the platform: {bands}. Native language: {native_language or 'unknown'}."
    )
    from ..config import get_settings

    data = await ai.complete_json(
        [{"role": "system", "content": system}, {"role": "user", "content": user_msg}], feature="plan", user_id=user_id, temperature=0.4, max_tokens=6000
    )
    weeks = []
    for i, w in enumerate(data.get("weeks") or [], start=1):
        if not isinstance(w, dict):
            continue
        tasks = []
        for t in w.get("tasks") or []:
            if not isinstance(t, dict) or not str(t.get("title") or "").strip():
                continue
            skill = str(t.get("skill") or "review").lower()
            skill = skill if skill in TASK_SKILLS else "review"
            try:
                day = max(1, min(7, int(t.get("day") or 1)))
                minutes = max(5, min(300, int(t.get("minutes") or 30)))
            except (TypeError, ValueError):
                day, minutes = 1, 30
            tasks.append(_task(day, skill, str(t["title"]).strip()[:200], str(t.get("description") or "").strip()[:1000], minutes))
        tasks.sort(key=lambda t: t["day"])
        goals = [str(g).strip() for g in w.get("goals") or [] if str(g).strip()][:5]
        weeks.append({"week": i, "focus": str(w.get("focus") or f"Неделя {i}").strip()[:120], "goals": goals, "tasks": tasks})
    if not weeks or not any(w["tasks"] for w in weeks):
        raise ai.AIError("Модель вернула пустой план. Попробуйте ещё раз.")
    tips = [str(t).strip() for t in data.get("tips") or [] if str(t).strip()][:8]
    return {"summary": str(data.get("summary") or "").strip(), "weeks": weeks[:12], "tips": tips, "model": get_settings().openrouter_model}, "ai"
