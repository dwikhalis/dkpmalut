// @vitest-environment dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import DashStats from "./DashStats";

vi.mock("@/lib/supabase/supabaseHelper", () => ({
  getNumUnreadMessages: async () => 2,
  getNumOf: async () => 5,
}));

afterEach(cleanup);

it("shows dashboard shortcuts with icons, counts, and the correct destinations", async () => {
  render(<DashStats />);
  const messages = await screen.findByRole("link", {
    name: /Pesan 2 pesan belum dibaca/,
  });
  const users = screen.getByRole("link", {
    name: /Pengguna 5 pengguna terdaftar/,
  });
  expect(messages.getAttribute("href")).toBe("/profile/pesan");
  expect(users.getAttribute("href")).toBe("/profile/pengguna");
  for (const link of screen.getAllByRole("link")) {
    expect(link.querySelector("svg")).toBeTruthy();
  }
  expect(
    screen.getByRole("link", { name: /Kelola Data/ }).getAttribute("href"),
  ).toBe("/profile/kelola-data");
  expect(
    screen.getByRole("link", { name: /Log Aktivitas/ }).getAttribute("href"),
  ).toBe("/profile/logs");
  expect(
    screen.getByRole("link", { name: /App CMS/ }).getAttribute("href"),
  ).toBe("/profile/app-cms");
});
