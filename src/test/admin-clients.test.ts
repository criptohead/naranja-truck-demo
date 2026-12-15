import { describe, expect, it } from "vitest";
import { sortClientsByBalance } from "@/lib/admin-clients";

describe("Admin clients", () => {
  it("sorts clients by balance descending without changing the source list", () => {
    const clients = [
      { user_id: "low", balance: 4_000 },
      { user_id: "high", balance: 20_000 },
      { user_id: "middle", balance: 10_000 },
    ];

    expect(sortClientsByBalance(clients).map((client) => client.user_id)).toEqual(["high", "middle", "low"]);
    expect(clients.map((client) => client.user_id)).toEqual(["low", "high", "middle"]);
  });
});
