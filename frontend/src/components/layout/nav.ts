import {
  BookOpenText,
  CalendarCheck,
  ChartLine,
  ClipboardList,
  GraduationCap,
  Headphones,
  History,
  Layers,
  LayoutDashboard,
  Library,
  Mic,
  PenLine,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; admin?: boolean };
export type NavGroup = { label: string | null; items: NavItem[] };

export const NAV: NavGroup[] = [
  { label: null, items: [{ href: "/dashboard", label: "Обзор", icon: LayoutDashboard }] },
  {
    label: "Практика",
    items: [
      { href: "/listening", label: "Listening", icon: Headphones },
      { href: "/reading", label: "Reading", icon: BookOpenText },
      { href: "/writing", label: "Writing", icon: PenLine },
      { href: "/speaking", label: "Speaking", icon: Mic },
      { href: "/mock-exams", label: "Пробные экзамены", icon: ClipboardList },
    ],
  },
  {
    label: "Обучение",
    items: [
      { href: "/tutor", label: "ИИ-преподаватель", icon: GraduationCap },
      { href: "/plan", label: "План подготовки", icon: CalendarCheck },
      { href: "/vocabulary", label: "Мой словарь", icon: Library },
      { href: "/flashcards", label: "Карточки", icon: Layers },
    ],
  },
  {
    label: "Результаты",
    items: [
      { href: "/progress", label: "Прогресс", icon: ChartLine },
      { href: "/results", label: "История", icon: History },
    ],
  },
  {
    label: "Аккаунт",
    items: [
      { href: "/settings", label: "Настройки", icon: Settings },
      { href: "/admin", label: "Админ-панель", icon: ShieldCheck, admin: true },
    ],
  },
];
