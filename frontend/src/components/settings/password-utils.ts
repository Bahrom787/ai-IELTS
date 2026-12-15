export type PasswordValues = { current: string; next: string; confirm: string };
export type PasswordErrors = Partial<Record<keyof PasswordValues, string>>;

export const MIN_PASSWORD_LENGTH = 8;

/** Client-side checks for the change-password form (the server re-checks the current password). */
export function validatePasswordChange(v: PasswordValues): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!v.current) errors.current = "Введите текущий пароль";
  if (!v.next) errors.next = "Введите новый пароль";
  else if (v.next.length < MIN_PASSWORD_LENGTH) errors.next = `Минимум ${MIN_PASSWORD_LENGTH} символов`;
  else if (v.current && v.next === v.current) errors.next = "Новый пароль совпадает с текущим";
  if (!v.confirm) errors.confirm = "Повторите новый пароль";
  else if (v.next && v.confirm !== v.next) errors.confirm = "Пароли не совпадают";
  return errors;
}

/** Rough strength score 0..4 for a hint bar (length + character variety). */
export function passwordStrength(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= MIN_PASSWORD_LENGTH) score++;
  if (pw.length >= 12) score++;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  if (kinds >= 2) score++;
  if (kinds >= 3) score++;
  return Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
}

export const STRENGTH_LABELS = ["", "Слабый", "Средний", "Хороший", "Надёжный"] as const;
