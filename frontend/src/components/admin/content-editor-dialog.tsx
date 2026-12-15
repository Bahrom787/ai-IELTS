"use client";

import { AlertTriangle, Braces, CheckCircle2, Info, Loader2, LocateFixed, Wand2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/blocks/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatBytes } from "@/lib/admin/admin-utils";
import {
  CONTENT_KIND_LABELS,
  CONTENT_KINDS,
  type ContentKind,
  contentTemplate,
  defaultModule,
  MODULE_LABELS,
  parseDataJson,
  slugify,
  SLUG_RE,
} from "@/lib/admin/content-templates";
import { DetailedApiError, requestDetailed } from "@/lib/admin/errors";
import { jsonErrorPosition } from "@/lib/admin/json-position";
import type { AdminContent, ContentModule } from "@/lib/types";
import { cn } from "@/lib/utils";

const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const LINE_HEIGHT = 20;

type FieldErrors = Partial<Record<"title" | "slug" | "module", string>>;

/** Create or edit a content item. `data` is edited as formatted JSON; the server validates it against the schema (docs/CONTENT.md). */
export function ContentEditorDialog({
  open,
  onOpenChange,
  item,
  defaultKind = "reading",
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: AdminContent | null;
  defaultKind?: ContentKind;
  onSaved: (item: AdminContent, created: boolean) => void;
}) {
  const isNew = !item;
  const [kind, setKind] = React.useState<ContentKind>(item?.kind ?? defaultKind);
  const [title, setTitle] = React.useState(item?.title ?? "");
  const [slug, setSlug] = React.useState(item?.slug ?? "");
  const [slugTouched, setSlugTouched] = React.useState(!isNew);
  const [mod, setMod] = React.useState<ContentModule>(item?.module ?? defaultModule(item?.kind ?? defaultKind));
  const [published, setPublished] = React.useState(item?.published ?? false);
  const [dataText, setDataText] = React.useState(() => pretty(item ? item.data : contentTemplate(defaultKind)));
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [serverErrors, setServerErrors] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [confirmTemplate, setConfirmTemplate] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const deferredText = React.useDeferredValue(dataText);
  const check = React.useMemo(() => parseDataJson(deferredText), [deferredText]);
  const errorPos = !check.ok ? jsonErrorPosition(check.error, deferredText) : null;
  const lines = React.useMemo(() => deferredText.split("\n").length, [deferredText]);
  const bytes = React.useMemo(() => new Blob([deferredText]).size, [deferredText]);

  const moduleOptions: ContentModule[] = kind === "mock" ? ["academic", "general"] : ["both", "academic", "general"];

  function changeKind(next: ContentKind) {
    const untouched = !dataText.trim() || dataText === pretty(contentTemplate(kind));
    setKind(next);
    if (untouched) setDataText(pretty(contentTemplate(next)));
    if (next === "mock" && mod === "both") setMod("academic");
    setServerErrors([]);
  }

  function changeTitle(v: string) {
    setTitle(v);
    if (!slugTouched) setSlug(slugify(v));
    if (errors.title) setErrors((e) => ({ ...e, title: undefined }));
  }

  function insertTemplate() {
    setDataText(pretty(contentTemplate(kind)));
    setServerErrors([]);
    textareaRef.current?.focus();
  }

  function requestTemplate() {
    const current = dataText.trim();
    if (current && dataText !== pretty(contentTemplate(kind))) setConfirmTemplate(true);
    else insertTemplate();
  }

  function formatJson() {
    const parsed = parseDataJson(dataText);
    if (parsed.ok) setDataText(pretty(parsed.value));
  }

  function goToError() {
    const el = textareaRef.current;
    if (!el || !errorPos) return;
    el.focus();
    el.setSelectionRange(errorPos.offset, Math.min(dataText.length, errorPos.offset + 1));
    el.scrollTop = Math.max(0, (errorPos.line - 4) * LINE_HEIGHT);
  }

  async function save() {
    if (saving) return;
    const found: FieldErrors = {};
    if (!title.trim()) found.title = "Введите название";
    if (!SLUG_RE.test(slug)) found.slug = "Латиница в нижнем регистре, цифры и дефисы: my-test-1";
    if (kind === "mock" && mod === "both") found.module = "Для пробного экзамена выберите Academic или General Training";
    setErrors(found);
    const parsed = parseDataJson(dataText);
    if (Object.keys(found).length || !parsed.ok) {
      if (!parsed.ok) toast.error("Исправьте JSON в поле data");
      return;
    }
    setSaving(true);
    setServerErrors([]);
    const body = { kind, slug, title: title.trim(), module: mod, published, data: parsed.value };
    try {
      const saved = item
        ? await requestDetailed<AdminContent>(`/admin/content/${item.id}`, { method: "PUT", json: body })
        : await requestDetailed<AdminContent>("/admin/content", { method: "POST", json: body });
      toast.success(isNew ? "Материал создан" : "Изменения сохранены");
      onSaved(saved, isNew);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof DetailedApiError) {
        setServerErrors(err.details);
        toast.error(err.status === 422 ? "Сервер отклонил материал — см. ошибки" : err.message);
      } else {
        toast.error(err instanceof Error ? err.message : "Не удалось сохранить");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent
        className="gap-5 sm:max-w-6xl"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            void save();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">{item ? `Редактирование: ${item.title}` : "Новый материал"}</DialogTitle>
          <DialogDescription>Метаданные слева, содержимое — JSON-документ в поле data (формат описан в docs/CONTENT.md).</DialogDescription>
        </DialogHeader>

        <form
          id="content-editor"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          noValidate
          className="grid min-w-0 gap-6 lg:grid-cols-[280px_1fr]"
        >
          <div className="grid content-start gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ce-kind">Вид</Label>
              <Select value={kind} onValueChange={(v) => changeKind(v as ContentKind)} disabled={!isNew}>
                <SelectTrigger id="ce-kind" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONTENT_KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {CONTENT_KIND_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isNew && <p className="text-xs text-muted-foreground">Вид существующего материала не меняется.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ce-title">Название</Label>
              <Input id="ce-title" value={title} onChange={(e) => changeTitle(e.target.value)} aria-invalid={!!errors.title} placeholder="Academic Reading Test 3" className="h-10" />
              {errors.title && <p className="text-xs font-medium text-destructive">{errors.title}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ce-slug">Slug</Label>
              <Input
                id="ce-slug"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value.trim().toLowerCase());
                  setSlugTouched(true);
                  if (errors.slug) setErrors((er) => ({ ...er, slug: undefined }));
                }}
                aria-invalid={!!errors.slug}
                placeholder="academic-reading-test-3"
                spellCheck={false}
                className="h-10 font-mono text-[13px]"
              />
              {errors.slug ? (
                <p className="text-xs font-medium text-destructive">{errors.slug}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Уникальный идентификатор; на него ссылаются пробные экзамены.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ce-module">Модуль</Label>
              <Select value={mod} onValueChange={(v) => setMod(v as ContentModule)}>
                <SelectTrigger id="ce-module" className="h-10" aria-invalid={!!errors.module}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {moduleOptions.map((m) => (
                    <SelectItem key={m} value={m}>
                      {MODULE_LABELS[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.module && <p className="text-xs font-medium text-destructive">{errors.module}</p>}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
              <div>
                <Label htmlFor="ce-published">Опубликован</Label>
                <p className="mt-1 text-xs text-muted-foreground">{published ? "Виден студентам" : "Черновик, скрыт от студентов"}</p>
              </div>
              <Switch id="ce-published" checked={published} onCheckedChange={setPublished} />
            </div>
            {kind === "listening" && (
              <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                Аудио загружается отдельно (действие «Аудио» в списке). Без записи скрипт озвучивается синтезом речи в браузере.
              </p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="ce-data" className="font-mono">
                data
              </Label>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="outline" onClick={requestTemplate}>
                  <Wand2 />
                  Шаблон
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={formatJson} disabled={!check.ok}>
                  <Braces />
                  Форматировать
                </Button>
              </div>
            </div>
            <textarea
              id="ce-data"
              ref={textareaRef}
              value={dataText}
              onChange={(e) => {
                setDataText(e.target.value);
                if (serverErrors.length) setServerErrors([]);
              }}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              wrap="off"
              aria-invalid={!check.ok}
              aria-describedby="ce-data-status"
              style={{ lineHeight: `${LINE_HEIGHT}px`, tabSize: 2 }}
              className={cn(
                "h-[52vh] min-h-72 w-full resize-y overflow-auto whitespace-pre rounded-xl border border-input bg-muted/30 p-3 font-mono text-[13px] shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30",
                !check.ok && "border-destructive/60 focus-visible:border-destructive focus-visible:ring-destructive/20",
              )}
            />
            <div id="ce-data-status" className="flex flex-wrap items-center justify-between gap-2 text-xs" aria-live="polite">
              {check.ok ? (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <CheckCircle2 className="size-3.5" />
                  JSON корректен — схему проверит сервер при сохранении
                </span>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1.5 text-destructive">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {errorPos ? `Строка ${errorPos.line}, столбец ${errorPos.column}: ` : ""}
                    {check.error}
                  </span>
                  {errorPos && (
                    <Button type="button" variant="link" size="sm" className="h-auto px-1 text-xs" onClick={goToError}>
                      <LocateFixed className="size-3" />
                      Перейти
                    </Button>
                  )}
                </span>
              )}
              <span className="text-muted-foreground tabular-nums">
                {lines} строк · {formatBytes(bytes)}
              </span>
            </div>
          </div>
        </form>

        {serverErrors.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>Сервер не принял материал</AlertTitle>
            <AlertDescription>
              <ul className="max-h-40 list-disc space-y-1 overflow-y-auto pl-4 font-mono text-xs">
                {serverErrors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter className="items-center">
          <span className="mr-auto hidden text-xs text-muted-foreground sm:block">
            <kbd className="rounded border bg-muted px-1 font-mono">Ctrl/⌘ + S</kbd> — сохранить
          </span>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Отмена
          </Button>
          <Button type="submit" form="content-editor" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {isNew ? "Создать" : "Сохранить"}
          </Button>
        </DialogFooter>

        <ConfirmDialog
          open={confirmTemplate}
          onOpenChange={setConfirmTemplate}
          title="Заменить data шаблоном?"
          description={`Текущее содержимое поля data будет заменено минимальным примером для вида «${CONTENT_KIND_LABELS[kind]}».`}
          confirmLabel="Заменить"
          onConfirm={insertTemplate}
        />
      </DialogContent>
    </Dialog>
  );
}
