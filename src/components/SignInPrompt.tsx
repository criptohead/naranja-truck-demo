import { Link } from "@tanstack/react-router";

export function SignInPrompt({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-4 mt-6 rounded-xl bg-card p-6 text-center shadow-soft">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <p className="mt-2 text-muted-foreground">{text}</p>
      <Link
        to="/auth"
        className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-primary px-6 font-bold text-primary-foreground"
      >
        Entrar con Google
      </Link>
    </div>
  );
}
