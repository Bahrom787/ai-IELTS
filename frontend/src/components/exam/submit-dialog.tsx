"use client";

import { AlertTriangle, Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { plural } from "./labels";

export function SubmitDialog({
  open,
  onOpenChange,
  total,
  unanswered,
  onConfirm,
  submitting,
  title = "Завершить и отправить?",
  description,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total?: number;
  unanswered?: number;
  onConfirm: () => void;
  submitting?: boolean;
  title?: string;
  description?: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description ?? "После отправки ответы изменить нельзя."}</DialogDescription>
        </DialogHeader>
        {unanswered != null && total != null && (
          <div className={unanswered > 0 ? "flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm" : "rounded-xl border bg-success/8 p-3 text-sm"}>
            {unanswered > 0 && <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />}
            <p>
              {unanswered > 0 ? (
                <>
                  Без ответа {unanswered} {plural(unanswered, ["вопрос", "вопроса", "вопросов"])} из {total}. Пустые ответы засчитываются как неверные.
                </>
              ) : (
                <>Вы ответили на все {total} вопросов.</>
              )}
            </p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Вернуться
          </Button>
          <Button onClick={onConfirm} disabled={submitting}>
            {submitting ? <Loader2 className="animate-spin" /> : <Send />}
            Отправить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
