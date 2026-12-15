"use client";

import { AudioLines, CheckCircle2, Loader2, Upload } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { upload } from "@/lib/api";
import { AUDIO_ACCEPT, formatBytes, validateAudioFile } from "@/lib/admin/admin-utils";
import { listeningSections } from "@/lib/admin/content-templates";
import type { AdminContent } from "@/lib/types";

/** Upload a recording for each Listening section: POST /admin/content/{id}/audio?section=N (multipart `file`). */
export function AudioUploadDialog({
  open,
  onOpenChange,
  item,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: AdminContent | null;
  onUpdated: (item: AdminContent) => void;
}) {
  const [busy, setBusy] = React.useState<{ section: number; name: string; size: number } | null>(null);
  const inputs = React.useRef<Record<number, HTMLInputElement | null>>({});
  const sections = item ? listeningSections(item.data) : [];

  async function onFile(section: number, file: File | undefined) {
    if (!item || !file) return;
    const problem = validateAudioFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy({ section, name: file.name, size: file.size });
    try {
      const form = new FormData();
      form.append("file", file);
      const updated = await upload<AdminContent>(`/admin/content/${item.id}/audio?section=${section}`, form);
      onUpdated(updated);
      toast.success(`Аудио для части ${section} загружено`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось загрузить файл");
    } finally {
      setBusy(null);
      const el = inputs.current[section];
      if (el) el.value = "";
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">Аудио: {item?.title}</DialogTitle>
          <DialogDescription>MP3, WAV, OGG или M4A до 30 МБ на каждую часть. Без записи студент слышит скрипт, озвученный синтезом речи браузера.</DialogDescription>
        </DialogHeader>
        {!sections.length ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">В документе нет секций (data.sections).</p>
        ) : (
          <ul className="space-y-3">
            {sections.map((s) => {
              const uploading = busy?.section === s.number;
              return (
                <li key={s.number} className="rounded-2xl border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-chart-2/12 text-chart-2">
                      <AudioLines className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">
                        Часть {s.number}
                        {s.title && s.title !== `Part ${s.number}` ? ` · ${s.title}` : ""}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {uploading ? (
                          `Загрузка ${busy.name} (${formatBytes(busy.size)})…`
                        ) : s.audio_url ? (
                          <span className="inline-flex items-center gap-1 text-success">
                            <CheckCircle2 className="size-3" />
                            Запись загружена
                          </span>
                        ) : (
                          "Синтез речи по скрипту"
                        )}
                      </div>
                    </div>
                    <input
                      ref={(el) => {
                        inputs.current[s.number] = el;
                      }}
                      type="file"
                      accept={AUDIO_ACCEPT}
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden
                      onChange={(e) => void onFile(s.number, e.target.files?.[0])}
                    />
                    <Button type="button" size="sm" variant={s.audio_url ? "outline" : "default"} disabled={!!busy} onClick={() => inputs.current[s.number]?.click()}>
                      {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
                      {s.audio_url ? "Заменить" : "Загрузить"}
                    </Button>
                  </div>
                  {s.audio_url && !uploading && (
                    <audio controls preload="none" src={s.audio_url} className="mt-3 h-10 w-full">
                      <track kind="captions" />
                    </audio>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">Чтобы вернуться к синтезу речи, укажите &quot;audio_url&quot;: null для нужной секции в редакторе data.</p>
      </DialogContent>
    </Dialog>
  );
}
