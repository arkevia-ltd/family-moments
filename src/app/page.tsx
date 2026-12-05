import Image from "next/image";
import Link from "next/link";
import { coverFontVars } from "./cover-fonts";
import bookIcon from "./icon.svg"; // the Family Moments book icon (also the site favicon)

// The frame (eyebrow, headline, rules, footer, chevron texture) follows the Arkevia brand kit
// (brand.arkevia.io). The workshop is the star: the Arkevia logo sits small in the footer only.
// The tool cards keep the playful colours and emoji used across the site for children.

const TOOLS = [
  { href: "/draw", emoji: "🎨", label: "① Draw it", hint: "Tell AI what to draw", colour: "bg-sky" },
  { href: "/write", emoji: "✍️", label: "② Write it", hint: "Turn your words into a story", colour: "bg-mint" },
  { href: "/change", emoji: "🪄", label: "③ Change it", hint: "Restyle a book cover", colour: "bg-sun" },
  { href: "/sample", emoji: "📖", label: "Our sample book", hint: "See what a finished book looks like", colour: "bg-blush" },
] as const;

const RULES = [
  { title: "Say it clearly.", line: "Tell AI exactly what you want." },
  { title: "Check it.", line: "AI makes mistakes. Can you spot them?" },
  { title: "You decide.", line: "Keep it, fix it or try again." },
] as const;

export default function Home() {
  return (
    <div className={`relative flex flex-1 flex-col overflow-hidden ${coverFontVars}`}>
      {/* Brand texture: nested copper chevrons, hero only, open space on the right. Decorative. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[url('/brand/chevron-lines.svg')] bg-cover bg-right-top bg-no-repeat opacity-80"
      />

      <main className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-6 pt-10 tall:pb-12 tall:pt-24">
        {/* Title block sits high on the page; the rules and tool cards fill the space below it. */}
        <section className="flex items-center gap-6 tall:gap-8">
          <Image src={bookIcon} alt="" priority className="h-28 w-28 shrink-0 tall:h-36 tall:w-36" />
          <div className="space-y-5 tall:space-y-9">
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-sm font-semibold uppercase tracking-[0.2em] text-copper-ink">Family AI workshop</span>
              <span className="text-copper-ink/60" aria-hidden>
                ·
              </span>
              <span className="font-[family-name:var(--font-lora)] text-xl italic text-ink">Flat Bush Library</span>
            </p>
            <h1 className="font-display text-6xl font-medium tracking-tight tall:text-7xl">Family Moments</h1>
            <p className="text-2xl text-ink/75">Make a family memory book with AI.</p>
          </div>
        </section>

        <div className="flex flex-1 flex-col justify-center gap-10 pt-10 tall:gap-16 tall:pt-20">
          <section aria-label="Three rules" className="grid gap-6 sm:grid-cols-3">
            {RULES.map((r) => (
              <div key={r.title} className="border-t-2 border-copper pt-4">
                <p className="font-display text-2xl font-medium">{r.title}</p>
                <p className="mt-1 text-lg text-ink/70">{r.line}</p>
              </div>
            ))}
          </section>

          <nav className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TOOLS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className={`${t.colour} flex min-h-36 flex-col tall:min-h-40 items-center justify-center gap-2 rounded-3xl border-2 border-ink/10 px-6 py-5 text-center transition hover:-translate-y-0.5 hover:border-ink/25`}
              >
                <span className="text-4xl leading-none tall:text-5xl" aria-hidden>
                  {t.emoji}
                </span>
                <span className="text-2xl font-bold">{t.label}</span>
                <span className="text-lg text-ink/70">{t.hint}</span>
              </Link>
            ))}
          </nav>
        </div>
      </main>

      <footer className="relative bg-night px-6 py-4 text-on-night">
        <div className="mx-auto flex w-full max-w-6xl justify-end text-base">
          <p className="flex items-center gap-3 text-on-night/80">
            Presented by
            {/* eslint-disable-next-line @next/next/no-img-element -- small brand SVG, used as supplied */}
            <img src="/brand/arkevia-horizontal-transparent-light-ink.svg" alt="Arkevia" className="h-6 w-auto" />
          </p>
        </div>
      </footer>
    </div>
  );
}
