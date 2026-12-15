"use client";

import { Headphones } from "lucide-react";

import { SkillCatalog, TipsCard } from "@/components/exam/skill-catalog";

export default function ListeningCatalogPage() {
  return (
    <SkillCatalog
      kind="listening"
      title="Listening"
      description="Четыре части, 40 вопросов, около 30 минут. Аудио воспроизводится записью или синтезом речи браузера по оригинальному скрипту."
      icon={Headphones}
      accent="primary"
      tips={
        <TipsCard
          items={[
            "Перед прослушиванием прочитайте вопросы части и подчеркните ключевые слова.",
            "Ответы в аудио идут в том же порядке, что и вопросы.",
            "Следите за ограничением по количеству слов в заданиях на заполнение пропусков.",
            "В режиме экзамена каждая часть звучит только один раз — как на настоящем IELTS.",
          ]}
        />
      }
    />
  );
}
