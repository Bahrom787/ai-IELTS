"use client";

import { BookOpenText } from "lucide-react";

import { SkillCatalog, TipsCard } from "@/components/exam/skill-catalog";

export default function ReadingCatalogPage() {
  return (
    <SkillCatalog
      kind="reading"
      title="Reading"
      description="Три текста, 40 вопросов, 60 минут. Выделяйте ключевые фразы прямо в тексте и добавляйте новые слова в словарь."
      icon={BookOpenText}
      accent="chart-2"
      tips={
        <TipsCard
          items={[
            "Сначала просмотрите текст за 2–3 минуты, чтобы понять структуру абзацев.",
            "В заданиях True / False / Not Given ищите точное утверждение, а не похожие слова.",
            "Распределяйте время: около 20 минут на каждый текст.",
            "Выделяйте ключевые слова — выделения сохраняются при переключении текстов.",
          ]}
        />
      }
    />
  );
}
