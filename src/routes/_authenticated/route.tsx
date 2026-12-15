import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireSignedIn } from "@/lib/auth-access";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: requireSignedIn,
  component: Outlet,
});