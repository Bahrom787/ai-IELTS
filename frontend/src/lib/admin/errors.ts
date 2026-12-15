// Detailed error handling for the admin content editor: unlike lib/api (first message only),
// it keeps every FastAPI/pydantic validation error so the editor can list them all.

export class DetailedApiError extends Error {
  status: number;
  details: string[];
  constructor(status: number, details: string[]) {
    super(details[0] ?? `Ошибка ${status}`);
    this.status = status;
    this.details = details;
  }
}

/** Location like ["body", "data", "sections", 0, "title"] -> "data.sections[0].title". */
export function formatLoc(loc: unknown): string {
  if (!Array.isArray(loc)) return "";
  let out = "";
  for (const part of loc) {
    if (part === "body") continue;
    if (typeof part === "number") out += `[${part}]`;
    else if (typeof part === "string" && part) out += out ? `.${part}` : part;
  }
  return out;
}

/** Turns an error response body into readable lines. */
export function errorDetails(status: number, body: unknown): string[] {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail;
    if (typeof d === "string" && d) return [d];
    if (Array.isArray(d) && d.length) {
      return d.map((item) => {
        if (typeof item === "string") return item;
        const e = (item ?? {}) as { msg?: unknown; loc?: unknown };
        const where = formatLoc(e.loc);
        const msg = typeof e.msg === "string" ? e.msg.replace(/^Value error, /, "") : "Неверное значение";
        return where ? `${where}: ${msg}` : msg;
      });
    }
  }
  if (typeof body === "string" && body.trim() && body.length < 300 && !body.trim().startsWith("<")) return [body.trim()];
  if (status === 401) return ["Требуется вход"];
  if (status === 403) return ["Недостаточно прав"];
  if (status === 404) return ["Не найдено"];
  if (status === 409) return ["Материал с таким slug уже существует"];
  if (status === 413) return ["Файл слишком большой"];
  if (status >= 500) return ["Ошибка сервера, попробуйте ещё раз"];
  return [`Ошибка ${status}`];
}

/** JSON request to /api that throws DetailedApiError with all messages. */
export async function requestDetailed<T>(path: string, init: { method: string; json?: unknown; body?: BodyInit }): Promise<T> {
  const headers = new Headers();
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.json);
  }
  const res = await fetch(`/api${path}`, { method: init.method, credentials: "same-origin", cache: "no-store", headers, body });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* keep raw text */
  }
  if (!res.ok) throw new DetailedApiError(res.status, errorDetails(res.status, data));
  return data as T;
}
