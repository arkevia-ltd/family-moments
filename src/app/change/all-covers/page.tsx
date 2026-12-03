import type { Metadata } from "next";
import { coverFontVars } from "@/app/cover-fonts";
import { BORDERS, DEFAULT_THEME, FONTS, LAYOUTS, STICKERS, type Theme } from "@/lib/theme";
import Cover from "../Cover";

// Check page for the team: every layout × border, plus every font and sticker. Not linked from the site.
export const metadata: Metadata = { title: "All covers · Family Moments" };

const COLOURS: Theme["colors"][] = [
  { background: "#0B1D3A", accent: "#FFD166", text: "#FFFFFF" },
  { background: "#FFE4F1", accent: "#E0479E", text: "#5A1038" },
  { background: "#E3F1DF", accent: "#2E7D4F", text: "#1C1A17" },
  { background: "#D4E6F0", accent: "#2F6F8F", text: "#1C1A17" },
];

export default function AllCovers() {
  const combos = LAYOUTS.flatMap((layout, li) =>
    BORDERS.map((border, bi) => ({
      ...DEFAULT_THEME,
      bookTitle: `${layout} · ${border}`,
      coverLayout: layout,
      border,
      font: FONTS[(li + bi) % FONTS.length],
      colors: COLOURS[(li + bi) % COLOURS.length],
      stickers: STICKERS.slice((li * 5 + bi) % 18, ((li * 5 + bi) % 18) + (bi % 4)).map((s) => s.id),
    })),
  );

  return (
    <main className={`${coverFontVars} space-y-10 p-8`}>
      <section>
        <h1 className="mb-4 font-display text-3xl font-bold">Layouts × borders</h1>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {combos.map((t) => (
            <Cover key={t.bookTitle} theme={t} />
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-4 font-display text-3xl font-bold">Fonts (long title)</h2>
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {FONTS.map((font) => (
            <Cover key={font} theme={{ ...DEFAULT_THEME, font, bookTitle: "The Patel Family Adventures" }} />
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-4 font-display text-3xl font-bold">Stickers</h2>
        <p className="text-4xl">{STICKERS.map((s) => `${s.emoji} `)}</p>
      </section>
    </main>
  );
}
