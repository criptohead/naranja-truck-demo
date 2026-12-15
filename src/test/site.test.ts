import { describe, expect, it } from "vitest";
import { SITE_URL } from "@/lib/site";

describe("Destino de los correos de acceso", () => {
  it("usa siempre el dominio público de Vercel", () => {
    expect(SITE_URL).toBe("https://naranja-truck.vercel.app");
  });
});
