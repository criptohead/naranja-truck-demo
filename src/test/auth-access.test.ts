import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAdmin, requireSignedIn } from "@/lib/auth-access";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: mocks.getUser },
    from: () => ({ select: () => ({ eq: mocks.eq }) }),
  },
}));

describe("Acceso al panel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirige a /auth cuando no hay sesión", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireSignedIn()).rejects.toMatchObject({ options: { to: "/auth", replace: true } });
  });

  it("redirige a /auth cuando la sesión no es válida", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error("expired") });
    await expect(requireSignedIn()).rejects.toMatchObject({ options: { to: "/auth" } });
  });

  it("espera la comprobación antes de permitir una sesión válida", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "cliente" } }, error: null });
    await expect(requireSignedIn()).resolves.toEqual({ user: { id: "cliente" } });
  });

  it("envía al menú a un cliente sin rol admin", async () => {
    mocks.eq.mockResolvedValue({ data: [{ role: "cliente" }], error: null });
    await expect(requireAdmin("cliente")).rejects.toMatchObject({ options: { to: "/menu" } });
  });

  it("permite el panel a un administrador", async () => {
    mocks.eq.mockResolvedValue({ data: [{ role: "admin" }], error: null });
    await expect(requireAdmin("admin")).resolves.toBeUndefined();
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "admin");
  });
});