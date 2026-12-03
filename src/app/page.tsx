import Link from "next/link";

const TOOLS = [
  { href: "/draw", label: "① Draw it", hint: "Tell AI what to draw", colour: "bg-sky" },
  { href: "/write", label: "② Write it", hint: "Turn your words into a story", colour: "bg-mint" },
  { href: "/change", label: "③ Change it", hint: "Restyle a book cover", colour: "bg-sun" },
  { href: "/sample", label: "Our sample book", hint: "See what a finished book looks like", colour: "bg-blush" },
] as const;

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-10 px-6 py-12">
      <header className="space-y-3">
        {/* Space for the Arkevia logo once the file arrives. */}
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Family Moments — try the building blocks
        </h1>
        <p className="text-xl text-ink/75">Say it clearly. Check it. You decide.</p>
      </header>

      <nav className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`${t.colour} flex min-h-40 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-ink/10 px-6 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}
          >
            <span className="text-2xl font-bold">{t.label}</span>
            <span className="text-lg text-ink/70">{t.hint}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
