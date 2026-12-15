import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { askNotificationPermission, registerPushToken } from "@/lib/push";

const KEY = "nt-notif-asked";

/** One-time friendly card asking to turn on notifications; registers the device afterwards. */
export function PushPrompt() {
  const { userId, profile } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!userId) return setShow(false);
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "granted") { void registerPushToken(userId); return; }
    setShow(Notification.permission === "default" && !localStorage.getItem(KEY) && !!profile?.full_name);
  }, [userId, profile?.full_name]);

  if (!show || !userId) return null;
  const close = () => { localStorage.setItem(KEY, "1"); setShow(false); };

  async function enable() {
    const r = await askNotificationPermission();
    close();
    if (r === "granted") { toast.success("Listo, te avisaremos"); void registerPushToken(userId!); }
    else if (r === "open-in-new-tab") toast.message("Abre la app en su propia pestaña para activar los avisos.");
    else if (r === "denied") toast.message("Puedes activar los avisos luego en los ajustes del navegador.");
  }

  return (
    <div className="fixed inset-x-3 top-[70px] z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-card p-3 shadow-lift">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft"><Bell className="size-5" /></span>
      <p className="flex-1 text-sm font-semibold">¿Te avisamos cuando tu pedido esté listo o te respondamos?</p>
      <button onClick={enable} className="rounded-full bg-primary px-3 py-2 text-sm font-bold text-primary-foreground">Activar</button>
      <button onClick={close} aria-label="Ahora no" className="p-1 text-muted-foreground"><X className="size-4" /></button>
    </div>
  );
}
