# AI IELTS: frontend

Next.js 16 (App Router) + TypeScript + Tailwind CSS v4. Общая инструкция в [../README.md](../README.md).

```bash
npm install
BACKEND_URL=http://localhost:8000 npm run dev
npm test          # vitest
npm run build     # standalone-сборка для Docker
```

- `src/lib/types.ts`: контракт API (все эндпоинты и типы ответов).
- `src/app/api/[...path]/route.ts`: прокси `/api/*` на FastAPI (`BACKEND_URL`), поэтому сессия хранится в cookie того же домена.
- `src/components/ui`: базовые компоненты в стиле shadcn/ui.
