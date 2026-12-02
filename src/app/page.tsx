import Link from "next/link";

// Minimal home for 12/2. The full home page (with Write it, Change it, sample book) is due 12/4.
const TOOLS = [
  { href: "/draw", label: "① Draw it", ready: true, colour: "bg-sky" },
  { href: "/write", label: "② Write it", ready: false, colour: "bg-mint" },
  { href: "/change", label: "③ Change it", ready: false, colour: "bg-sun" },
] as const;

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-10 px-6 py-12">
      <header className="space-y-3">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Family Moments — try the building blocks
        </h1>
        <p className="text-xl text-ink/75">Three little AI tools. You tell the story — AI helps, and you check it.</p>
      </header>

      <nav className="grid gap-5 sm:grid-cols-3">
        {TOOLS.map((t) =>
          t.ready ? (
            <Link
              key={t.href}
              href={t.href}
              className={`${t.colour} flex min-h-32 items-center justify-center rounded-3xl border-2 border-ink/10 px-6 text-2xl font-bold shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}
            >
              {t.label}
            </Link>
          ) : (
            <div
              key={t.href}
              aria-disabled
              className="flex min-h-32 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-ink/15 bg-card px-6 text-2xl font-bold text-ink/40"
            >
              {t.label}
              <span className="text-base font-medium">Coming soon</span>
            </div>
          ),
        )}
      </nav>
    </main>
  );
}
