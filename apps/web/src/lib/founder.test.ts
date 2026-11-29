import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rankConfirmed } from "../../functions/api/founder.js";

describe("founder rank", () => {
  it("orders confirmed users by created_at then id and flags the first hundred", () => {
    const users = [
      { id: "b", created_at: "2026-02-01T00:00:00Z", email_confirmed_at: "2026-02-01T00:00:00Z" },
      { id: "a", created_at: "2026-01-01T00:00:00Z", email_confirmed_at: "2026-01-01T00:00:00Z" },
      { id: "c", created_at: "2026-01-01T00:00:00Z", email_confirmed_at: "2026-01-02T00:00:00Z" },
      { id: "d", created_at: "2026-03-01T00:00:00Z", email_confirmed_at: null },
    ];
    expect(rankConfirmed("a", users)).toEqual({ index: 1, founder: true });
    expect(rankConfirmed("c", users)?.index).toBe(2);
    expect(rankConfirmed("b", users)?.index).toBe(3);
    expect(rankConfirmed("d", users)).toBeNull();
    const late = Array.from({ length: 100 }, (_, index) => ({
      id: `u${String(index).padStart(3, "0")}`,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
      email_confirmed_at: "2026-01-02T00:00:00Z",
    }));
    late.push({ id: "late", created_at: "2026-06-01T00:00:00Z", email_confirmed_at: "2026-06-01T00:00:00Z" });
    expect(rankConfirmed("late", late)).toEqual({ index: 101, founder: false });
  });

  it("keeps the Pages function free of secrets and on the agreed status codes", () => {
    const source = readFileSync(new URL("../../functions/api/founder.js", import.meta.url), "utf8");
    expect(source).toContain("SUPABASE_URL");
    expect(source).toContain("SUPABASE_SECRET_KEY");
    expect(source).toContain("email_confirmed_at");
    expect(source).toContain("/auth/v1/user");
    expect(source).toContain("/auth/v1/admin/users?page=");
    expect(source).toContain("per_page=1000");
    expect(source).toContain("no-store");
    for (const status of ["503", "401", "403", "404", "405"]) expect(source).toContain(status);
    expect(source).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/);
  });
});
