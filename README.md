# AI IELTS

Платформа для самостоятельной подготовки к IELTS **Academic** и **General Training**: тесты Listening и Reading
с автоматической проверкой, Writing и Speaking с оценкой ИИ по четырём открытым критериям IELTS, полные пробные
экзамены, прогресс, личный словарь с карточками, персональный план и ИИ-преподаватель.

> Баллы Writing и Speaking, а также итог пробного экзамена, это **приблизительная оценка, а не официальный балл IELTS**.
> Платформа не связана с British Council, IDP или Cambridge University Press & Assessment.

## Возможности

| Раздел | Что есть |
| --- | --- |
| **Listening** | 2 полных теста по 4 части (40 вопросов). Аудиоплеер с озвучкой скрипта голосом браузера или загруженным админом аудио, таймер, режимы «практика» и «экзамен», типы: multiple choice, matching, gap fill, short answer. Автопроверка, перевод в band, разбор с пояснениями и скриптом. |
| **Reading** | Academic и General Training тесты (по 40 вопросов): выделение текста маркером, таймер на 60 минут, TFNG/YNNG, matching headings и др., подсчёт правильных ответов и band. |
| **Writing** | 13 заданий (Academic Task 1 с графиками, GT Task 1 письма, Task 2 эссе). Счётчик слов, таймер, автосохранение. ИИ оценивает Task Achievement/Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy, находит ошибки с объяснениями и подсветкой в тексте, разбирает структуру, даёт рекомендации и улучшенный абзац. |
| **Speaking** | 6 тем, симуляция трёх частей (Part 2 с карточкой, минутой подготовки и таймером). Запись голоса, распознавание речи моделью с аудио-входом, оценка беглости, лексики, грамматики и произношения с честным описанием ограничений. |
| **Пробные экзамены** | Academic и General Training: все четыре навыка подряд, итоговый band по правилам округления IELTS. |
| **Прогресс** | История попыток, графики баллов и активности, число учебных дней, слабые места относительно цели. |
| **Словарь и карточки** | Личный словарь (добавление из текстов, объяснение слова ИИ, теги), повторение карточек по алгоритму SM-2. |
| **План подготовки** | По дате экзамена, цели и часам в неделю: детерминированный план или персональный план от ИИ, отметка выполненных задач. |
| **ИИ-преподаватель** | Чат со стримингом ответа, история диалогов, ответы на языке ученика. |
| **Админ-панель** | Статистика, пользователи (роли, блокировка), редактор материалов с валидацией, загрузка аудио для Listening, журнал запросов к ИИ (токены, задержка, ошибки). |

## Стек

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, компоненты в стиле shadcn/ui (Radix), Recharts, Vitest.
- **Backend:** FastAPI, SQLAlchemy 2 (async) + asyncpg, Alembic, Pydantic v2, JWT в httpOnly-cookie, pytest.
- **База данных:** PostgreSQL 16.
- **ИИ:** OpenRouter API (текстовая модель для оценки и чата, аудио-модель для распознавания речи). Ключ хранится только на сервере.

Подробнее: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), формат материалов: [docs/CONTENT.md](docs/CONTENT.md).

## Быстрый старт (Docker)

```bash
cp .env.example .env
# заполните POSTGRES_PASSWORD, JWT_SECRET, OPENROUTER_API_KEY и ADMIN_EMAILS
docker compose up -d --build
```

Откройте http://localhost:3000 и зарегистрируйтесь. Аккаунт с email из `ADMIN_EMAILS` получает права администратора.
Миграции применяются при старте backend, учебные материалы загружаются в базу автоматически.

## Локальная разработка

Нужны Python 3.12+, Node.js 22+ и PostgreSQL 16.

```bash
# база
createuser -P ielts            # пароль: ielts
createdb -O ielts ielts

# backend
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
cp ../.env.example .env        # укажите DATABASE_URL=postgresql+asyncpg://ielts:ielts@localhost:5432/ielts и OPENROUTER_API_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000     # документация API: http://localhost:8000/api/docs

# frontend (в другом терминале)
cd frontend
npm install
BACKEND_URL=http://localhost:8000 npm run dev  # http://localhost:3000
```

Frontend обращается к API через собственный адрес (`/api/*` проксируется на `BACKEND_URL`), поэтому cookie и CORS настраивать не нужно.

### Команды backend

```bash
python -m app.cli seed            # загрузить новые материалы из backend/app/content
python -m app.cli seed --force    # перезаписать материалы в базе версиями из файлов
python -m app.cli create-admin you@example.com   # создать администратора или выдать права
```

## Настройка ИИ

1. Получите ключ на https://openrouter.ai/keys и укажите `OPENROUTER_API_KEY`.
2. `OPENROUTER_MODEL` (по умолчанию `openai/gpt-4.1-mini`): оценка Writing и Speaking, преподаватель, объяснения слов, ИИ-план.
3. `OPENROUTER_AUDIO_MODEL` (по умолчанию `google/gemini-2.5-flash`): распознавание речи. Модель должна принимать `input_audio`;
   браузер присылает запись в WAV 16 кГц моно.

### ИИ на своём компьютере

Вместо OpenRouter тексты может проверять модель в LM Studio, Magnitude или Ollama:

1. Запустите программу и загрузите модель. В LM Studio включите сервер во вкладке Developer.
2. Задайте `AI_PROVIDER=lmstudio` (или `magnitude`, `ollama`) и перезапустите backend. `AI_MODEL` можно не задавать: берётся загруженная модель.

Тексты при этом не уходят в интернет. Локальные текстовые модели не слышат, поэтому распознавание речи в Speaking выключено,
пока вы не разрешите отправлять записи: `AI_AUDIO_PROVIDER=openrouter`. Качество оценки зависит от модели и с настоящими
локальными моделями не сравнивалось. Для платного сервиса есть дневной лимит `AI_DAILY_TOKENS_PER_USER`.

Работу с моделями выполняет общая библиотека экосистемы `ai_core`, её копия лежит в `backend/app/ai_core`. Копию не правят:
исходник в [ai-code-editor/ai-core](https://github.com/Bahrom787/ai-code-editor/tree/main/ai-core).

Без ключа и без локальной модели платформа работает: Listening, Reading, прогресс, словарь, карточки и план по правилам доступны, а ИИ-функции
показывают понятное сообщение. Каждый запрос к ИИ записывается в журнал (`ai_usage`), его видно в админ-панели.
Частота запросов к ИИ ограничена (`AI_RATE_LIMIT_PER_MINUTE` на пользователя).

## Как считаются баллы

- **Listening и Reading:** число правильных ответов переводится в band по таблицам, близким к публикуемым ориентирам
  (у Academic и General Training Reading они разные). Ответы сравниваются без учёта регистра, артиклей и пунктуации.
- **Writing и Speaking:** модель выставляет band по каждому из четырёх критериев, итог считает сервер как среднее,
  округлённое до 0.5. Ошибки, которых нет в тексте, отбрасываются.
- **Итог пробного экзамена:** Writing = (Task 1 + 2 × Task 2) / 3, общий балл = среднее четырёх навыков с округлением IELTS
  (.25 вверх до .5, .75 вверх до целого).

Все оценки приблизительные и не заменяют официальный экзамен.

## Учебные материалы

Все тексты, аудиоскрипты, задания и темы написаны специально для этого проекта и не копируют материалы
Cambridge, British Council, IDP или официальные тесты IELTS. Добавлять можно только собственные материалы или материалы
с открытой лицензией (с указанием источника в `attribution`), см. [docs/CONTENT.md](docs/CONTENT.md).

## Тесты

```bash
# backend: нужна PostgreSQL с базой ielts_test (DATABASE_URL можно переопределить)
createdb -O ielts ielts_test
cd backend && pytest

# frontend
cd frontend && npm test && npx tsc --noEmit && npm run lint
```

Тесты backend не обращаются к OpenRouter: запросы перехватывает имитация API (`tests/fake_openrouter.py`).

## Лицензия

MIT, см. [LICENSE](LICENSE).
