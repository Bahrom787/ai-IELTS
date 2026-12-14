# Учебные материалы: формат и происхождение

Все тексты, аудиоскрипты, задания и вопросы в `backend/app/content/` написаны специально для этого
проекта и являются оригинальными. Они **не** скопированы из Cambridge IELTS, официальных
образцов IELTS (British Council, IDP, Cambridge University Press & Assessment) или других
изданий. Аудио для Listening по умолчанию воспроизводится синтезом речи браузера по
оригинальному скрипту; администратор может загрузить собственную запись.

Материалы распространяются под той же лицензией, что и код (см. `LICENSE`).
Если вы добавляете чужие материалы, используйте только открыто лицензированные
(например, CC BY / CC BY-SA) и указывайте источник и лицензию в поле `data.attribution`.

## Файлы

Каждый файл `backend/app/content/<kind>/<slug>.json`:

```json
{
  "kind": "listening | reading | writing | speaking | mock",
  "slug": "kebab-case-unique-id",
  "title": "Human title",
  "module": "academic | general | both",
  "published": true,
  "data": { ... }
}
```

При старте бэкенд загружает файлы в таблицу `content_items` (только новые slug;
изменения из админки не перезаписываются). Принудительная перезагрузка:
`python -m app.cli seed --force`.

## data по видам

Общие поля для всех видов: `description` (string), `difficulty` (`easy|medium|hard`),
`attribution` (string, необязательно).

### Группы вопросов (Listening и Reading)

```json
{
  "type": "multiple_choice | true_false_not_given | yes_no_not_given | matching | gap_fill | short_answer",
  "instructions": "Choose the correct letter, A, B or C.",
  "title": "optional heading, e.g. 'Booking form'",
  "options": [{"key": "A", "text": "..."}],      // только для matching: общий список
  "word_limit": 2,                                  // для gap_fill / short_answer
  "questions": [
    {
      "number": 1,                                  // сквозная нумерация в тесте: 1..N
      "text": "The guided tour starts at ____ .",   // для gap_fill обязателен "____"
      "options": [{"key": "A", "text": "..."}],     // только для multiple_choice
      "answer": ["9.30", "9:30", "half past nine"], // все допустимые ответы
      "explanation": "The guide says the tour 'begins at half past nine'."
    }
  ]
}
```

Правила ответов:
- `multiple_choice`, `matching`: `answer` = `["B"]` (ключ варианта).
- `true_false_not_given`: `["TRUE"]`, `["FALSE"]` или `["NOT GIVEN"]`; `yes_no_not_given` — `YES/NO/NOT GIVEN`.
- `gap_fill`, `short_answer`: перечислите все разумные написания (числа цифрами и словами,
  британское/американское написание). Сравнение без учёта регистра, лишних пробелов,
  конечной пунктуации и артикля в начале. Ответ должен укладываться в `word_limit`.

### listening

```json
{
  "description": "...", "difficulty": "medium", "duration_minutes": 30,
  "sections": [
    {
      "number": 1,
      "title": "Part 1",
      "context": "A man phones a sports centre to ask about membership.",
      "audio_url": null,
      "voices": {"Receptionist": "female", "Daniel": "male"},
      "transcript": [{"speaker": "Receptionist", "text": "Good morning, ..."}],
      "question_groups": [ ... ]
    }
  ]
}
```

4 части (Part 1: бытовой диалог, Part 2: монолог на бытовую тему, Part 3: учебная дискуссия
2–3 человек, Part 4: академическая лекция), по 10 вопросов, всего 40. Ответы должны звучать
в скрипте в том же порядке, что и вопросы.

### reading

```json
{
  "description": "...", "difficulty": "medium", "duration_minutes": 60,
  "passages": [
    {
      "number": 1,
      "title": "...", "subtitle": null,
      "paragraphs": [{"label": "A", "text": "..."}],
      "question_groups": [ ... ]
    }
  ]
}
```

3 текста, 13–14 вопросов на текст, всего 40. `label` (A, B, C…) нужен, когда вопросы
ссылаются на абзацы (matching information / headings), иначе `null`.

### writing

```json
{
  "description": "...", "difficulty": "medium",
  "task_type": 1,
  "prompt": "The chart below shows ... Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  "instructions": "Write at least 150 words.",
  "min_words": 150, "time_minutes": 20,
  "visual": {
    "kind": "bar | line | pie | table",
    "title": "...", "x_label": "Year", "y_label": "Percentage", "unit": "%",
    "categories": ["2000", "2005", "2010"],
    "series": [{"name": "Country A", "values": [10, 12, 15]}]
  },
  "bullets": []
}
```

Academic Task 1 — `visual` с вымышленными данными. General Task 1 — письмо: `visual: null`,
`bullets` — три пункта письма. Task 2 — эссе: `task_type: 2`, `min_words: 250`,
`time_minutes: 40`, `visual: null`, `bullets: []`.

### speaking

```json
{
  "description": "...", "difficulty": "medium",
  "part1": {"topic": "Hometown", "questions": ["...", "..."]},
  "part2": {"topic": "...", "cue_card": "Describe a ...", "bullets": ["what it was", "..."],
            "preparation_seconds": 60, "speaking_seconds": 120},
  "part3": {"topic": "...", "questions": ["...", "..."]}
}
```

### mock

```json
{
  "description": "...", "difficulty": "medium",
  "listening": "<slug>", "reading": "<slug>",
  "writing_task1": "<slug>", "writing_task2": "<slug>", "speaking": "<slug>"
}
```

`module` пробного экзамена — `academic` или `general`; Reading и Writing Task 1 должны
соответствовать модулю.
