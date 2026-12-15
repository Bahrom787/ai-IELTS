import { describe, expect, it } from "vitest";

import { passwordStrength, validatePasswordChange } from "./password-utils";

describe("validatePasswordChange", () => {
  it("requires all fields", () => {
    expect(validatePasswordChange({ current: "", next: "", confirm: "" })).toEqual({
      current: "Введите текущий пароль",
      next: "Введите новый пароль",
      confirm: "Повторите новый пароль",
    });
  });
  it("checks length, reuse and confirmation", () => {
    expect(validatePasswordChange({ current: "old-password", next: "short", confirm: "short" })).toEqual({ next: "Минимум 8 символов" });
    expect(validatePasswordChange({ current: "same-password", next: "same-password", confirm: "same-password" })).toEqual({
      next: "Новый пароль совпадает с текущим",
    });
    expect(validatePasswordChange({ current: "old-password", next: "new-password", confirm: "new-passw0rd" })).toEqual({ confirm: "Пароли не совпадают" });
    expect(validatePasswordChange({ current: "old-password", next: "new-password", confirm: "new-password" })).toEqual({});
  });
});

describe("passwordStrength", () => {
  it("grows with length and variety", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("abc")).toBe(0);
    expect(passwordStrength("abcdefgh")).toBe(1);
    expect(passwordStrength("abcdefg1")).toBe(2);
    expect(passwordStrength("Abcdefgh12!x")).toBe(4);
  });
});
