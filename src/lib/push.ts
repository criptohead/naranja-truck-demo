import { supabase } from "@/integrations/supabase/client";

const env = import.meta.env;
const appId = env["VITE_FIREBASE_APP_ID"] as string | undefined;
const vapidKey = env["VITE_FIREBASE_VAPID_KEY"] as string | undefined;
const firebaseConfig = {
  apiKey: env["VITE_FIREBASE_API_KEY"] as string | undefined,
  projectId: env["VITE_FIREBASE_PROJECT_ID"] as string | undefined,
  appId,
  messagingSenderId: (env["VITE_FIREBASE_MESSAGING_SENDER_ID"] as string | undefined) || appId?.split(":")[1] || "",
};

export const pushConfigured = !!(firebaseConfig.apiKey && firebaseConfig.projectId && appId && vapidKey);

export type PermissionResult = "granted" | "denied" | "unsupported" | "open-in-new-tab";

/** Asks for notification permission (call from a tap). */
export async function askNotificationPermission(): Promise<PermissionResult> {
  if (typeof Notification === "undefined") return "unsupported";
  if (window.top !== window.self) return "open-in-new-tab";
  const p = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  return p === "granted" ? "granted" : "denied";
}

/** Registers this device for background push (only when Firebase is configured and permission granted). */
export async function registerPushToken(userId: string) {
  try {
    if (!pushConfigured || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (window.top !== window.self || !("serviceWorker" in navigator)) return;
    const [{ initializeApp, getApps }, { getMessaging, getToken, isSupported }] = await Promise.all([
      import("firebase/app"),
      import("firebase/messaging"),
    ]);
    if (!(await isSupported())) return;
    const query = new URLSearchParams(firebaseConfig as Record<string, string>).toString();
    const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${query}`, {
      scope: "/firebase-cloud-messaging-push-scope",
    });
    const app = getApps()[0] ?? initializeApp(firebaseConfig as Record<string, string>);
    const token = await getToken(getMessaging(app), { vapidKey: vapidKey!, serviceWorkerRegistration: registration });
    if (token) {
      await supabase.from("user_push_tokens").upsert({ user_id: userId, token, updated_at: new Date().toISOString() });
    }
  } catch (e) {
    console.warn("No se pudo activar notificaciones push", e);
  }
}
