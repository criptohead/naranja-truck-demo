import { Check, Gift } from "lucide-react";
import { cn } from "@/lib/utils";

/** 5-dot progress: after 5 stamps, the next "Con todos los poderes" is 50% off. */
export function StampDots({ count }: { count: number }) {
  const filled = Math.min(count, 5);
  const ready = count >= 5;
  return (
    <div className="rounded-xl bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="font-extrabold">Todos los poderes: 6.º al 50%</p>
        <span className="text-sm font-bold text-success">{filled}/5</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "flex size-10 items-center justify-center rounded-full border-2",
              i < filled ? "border-success bg-success text-success-foreground" : "border-dashed border-border bg-muted",
            )}
          >
            {i < filled && <Check className="size-5" strokeWidth={3} />}
          </span>
        ))}
        <span
          className={cn(
            "ml-1 flex size-10 items-center justify-center rounded-full border-2",
            ready ? "border-success bg-success-soft text-success" : "border-border text-muted-foreground",
          )}
        >
          <Gift className="size-5" />
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {ready
          ? "¡Tu próximo jugo Con todos los poderes va al 50%!"
          : `Te faltan ${5 - filled} para tu jugo al 50%. Los sellos no vencen.`}
      </p>
    </div>
  );
}
