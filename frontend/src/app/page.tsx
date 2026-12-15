import type { Metadata } from "next";

import { LandingHeader } from "@/components/landing/landing-header";
import { AIFeedback, Faq, Features, FinalCta, Footer, Hero, HowItWorks, Skills, Transparency } from "@/components/landing/landing-sections";

export const metadata: Metadata = {
  title: { absolute: "AI IELTS — подготовка к IELTS с персональным ИИ-преподавателем" },
  description:
    "Listening, Reading, Writing и Speaking с ИИ-проверкой по критериям IELTS, пробные экзамены, графики прогресса, словарь с карточками и персональный план подготовки.",
};

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <Skills />
        <AIFeedback />
        <Features />
        <HowItWorks />
        <Transparency />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
