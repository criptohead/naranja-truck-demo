import { STATUS_LABEL } from "@/lib/orders";
import { cn } from "@/lib/utils";

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "entregado" || status === "aprobada"
      ? "bg-success-soft text-success"
      : status === "rechazada" || status === "cancelado"
        ? "bg-muted text-muted-foreground"
        : "bg-primary-soft text-foreground";
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", tone)}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
