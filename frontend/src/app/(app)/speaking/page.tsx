"use client";

import { Mic } from "lucide-react";

import { SkillCatalog, TipsCard } from "@/components/exam/skill-catalog";

export default function SpeakingCatalogPage() {
  return (
    <SkillCatalog
      kind="speaking"
      title="Speaking"
      description="Симуляция устного экзамена: Part 1, карточка Part 2 с подготовкой и дискуссия Part 3. Экзаменатор задаёт вопросы голосом, ответы записываются и оцениваются ИИ."
      icon={Mic}
      accent="chart-4"
      tips={
        <TipsCard
          items={[
            "Используйте наушники с микрофоном и найдите тихое место.",
            "В Part 1 отвечайте 2–3 предложениями, не односложно.",
            "В Part 2 говорите все 2 минуты: используйте заметки как план.",
            "В Part 3 обосновывайте мнение и приводите примеры.",
          ]}
        />
      }
    />
  );
}
