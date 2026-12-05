// Renders a book cover from a theme object. Everything scales with the cover's width (container query units),
// so it looks the same on an iPad and on the projector.

import { useId, type CSSProperties, type ReactNode } from "react";
import { STICKERS, type Theme } from "@/lib/theme";

const FONT_FAMILY: Record<Theme["font"], string> = {
  plain: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
  handwritten: "var(--font-caveat), cursive",
  rounded: "var(--font-fredoka), ui-rounded, sans-serif",
  storybook: "var(--font-lora), Georgia, serif",
};

const FONT_STYLE: Record<
  Theme["font"],
  { weight: number; scale: number; tracking: string }
> = {
  plain: { weight: 700, scale: 1, tracking: "-0.02em" },
  handwritten: { weight: 700, scale: 1.3, tracking: "0" },
  rounded: { weight: 600, scale: 1.05, tracking: "0" },
  storybook: { weight: 600, scale: 1, tracking: "0" },
};

const STICKER_SLOTS: CSSProperties[] = [
  { top: "8%", right: "8%", transform: "rotate(12deg)" },
  { bottom: "8%", left: "8%", transform: "rotate(-10deg)" },
  { bottom: "8%", right: "10%", transform: "rotate(6deg)" },
];

const EMOJI = Object.fromEntries(STICKERS.map((s) => [s.id, s.emoji]));

/** `picture` (optional, a path under public/) replaces the stand-in scene; only the sample book uses it. */
export default function Cover({ theme, picture }: { theme: Theme; picture?: string }) {
  const { background, accent, text } = theme.colors;
  const f = FONT_STYLE[theme.font];
  // Three sizes so a 40-character title still fits every layout (checked on big-picture + handwritten).
  const len = theme.bookTitle.length;
  const titleSize = len > 32 ? 7 : len > 22 ? 8.5 : 11;
  const hasBorder = theme.border !== "none";

  const title = (
    <h2
      className="text-balance break-words text-center leading-[1.05]"
      style={{
        fontFamily: FONT_FAMILY[theme.font],
        fontWeight: f.weight,
        letterSpacing: f.tracking,
        fontSize: `${titleSize * f.scale}cqw`,
        color: text,
      }}
    >
      {theme.bookTitle}
    </h2>
  );

  let body: ReactNode;
  switch (theme.coverLayout) {
    case "big-picture":
      body = (
        <div className="flex h-full flex-col gap-[5cqw]">
          <div className="min-h-0 flex-[3] overflow-hidden rounded-[4cqw]">
            <Scene accent={accent} picture={picture} />
          </div>
          <div className="flex flex-[2] items-center justify-center">
            {title}
          </div>
        </div>
      );
      break;
    case "frame":
      body = (
        <div
          className="flex h-full flex-col items-center justify-center gap-[4cqw] rounded-[2cqw] p-[7cqw]"
          style={{ border: `1.6cqw double ${accent}` }}
        >
          <span style={{ color: accent, fontSize: "6cqw" }} aria-hidden>
            ✦
          </span>
          {title}
          <span style={{ color: accent, fontSize: "6cqw" }} aria-hidden>
            ✦
          </span>
        </div>
      );
      break;
    case "polaroid":
      body = (
        <div className="flex h-full flex-col items-center gap-[6cqw] pt-[3cqw]">
          <div
            className="w-[72%] bg-white p-[3.5cqw] pb-[12cqw] shadow-[0_1.5cqw_3cqw_rgba(0,0,0,0.18)]"
            style={{ transform: "rotate(-3deg)" }}
          >
            <div className="aspect-square overflow-hidden">
              <Scene accent={accent} picture={picture} />
            </div>
          </div>
          <div className="flex flex-1 items-center">{title}</div>
        </div>
      );
      break;
    default:
      body = (
        <div className="flex h-full flex-col items-center justify-center gap-[5cqw]">
          {title}
          <span
            className="block h-[1.4cqw] w-[28cqw] rounded-full"
            style={{ background: accent }}
            aria-hidden
          />
        </div>
      );
  }

  // The outer element is the size container; cqw units inside it measure the cover's width.
  return (
    <div className="w-full [container-type:inline-size]">
      <div
        className="relative aspect-[3/4] w-full overflow-hidden rounded-r-[3cqw] rounded-l-[1cqw] shadow-[0_2cqw_5cqw_rgba(28,26,23,0.25)]"
        style={{ background }}
        role="img"
        aria-label={`Book cover: ${theme.bookTitle}`}
      >
        {/* spine shading */}
        <div
          className="absolute inset-y-0 left-0 w-[4cqw] bg-gradient-to-r from-black/15 to-transparent"
          aria-hidden
        />
        {theme.border !== "none" && (
          <BorderPattern kind={theme.border} colour={accent} />
        )}
        <div
          className={`absolute inset-0 ${hasBorder ? "p-[13cqw]" : "p-[9cqw]"}`}
        >
          {body}
        </div>
        {theme.stickers.map((id, i) => (
          <span
            key={id}
            className="absolute leading-none drop-shadow-[0_0.6cqw_0.6cqw_rgba(0,0,0,0.2)]"
            style={{ ...STICKER_SLOTS[i], fontSize: "13cqw" }}
            aria-hidden
          >
            {EMOJI[id]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A simple sun-and-hills picture in the accent colour (stands in for the family's own drawing). */
function Scene({ accent, picture }: { accent: string; picture?: string }) {
  if (picture) {
    // eslint-disable-next-line @next/next/no-img-element -- static file from public/
    return <img src={picture} alt="" className="h-full w-full object-cover object-[50%_60%]" />;
  }
  return (
    <svg
      viewBox="0 0 200 150"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden
    >
      <rect width="200" height="150" fill={accent} opacity="0.18" />
      <circle cx="152" cy="42" r="18" fill={accent} opacity="0.85" />
      <path
        d="M0 112 Q50 70 100 104 T200 92 V150 H0Z"
        fill={accent}
        opacity="0.5"
      />
      <path d="M0 130 Q60 104 120 128 T200 122 V150 H0Z" fill={accent} />
    </svg>
  );
}

const TILE = 24;

function Shape({
  kind,
  colour,
}: {
  kind: Exclude<Theme["border"], "none">;
  colour: string;
}) {
  switch (kind) {
    case "stars":
      return (
        <polygon
          fill={colour}
          points="12,3 14.6,9.2 21.4,9.6 16.2,13.9 17.9,20.5 12,16.9 6.1,20.5 7.8,13.9 2.6,9.6 9.4,9.2"
        />
      );
    case "hearts":
      return (
        <path
          fill={colour}
          d="M12 20 C4 14 3 9.5 6 6.8 C8.4 4.7 11 6 12 8 C13 6 15.6 4.7 18 6.8 C21 9.5 20 14 12 20Z"
        />
      );
    case "leaves":
      return (
        <g transform="rotate(-35 12 12)">
          <ellipse cx="12" cy="12" rx="9" ry="4.6" fill={colour} />
          <line
            x1="4"
            y1="12"
            x2="20"
            y2="12"
            stroke="white"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
        </g>
      );
    case "waves":
      return (
        <path
          d="M0 13 Q6 5 12 13 T24 13"
          fill="none"
          stroke={colour}
          strokeWidth="3"
          strokeLinecap="round"
        />
      );
  }
}

/** A band of repeating shapes around the cover edge. */
function BorderPattern({
  kind,
  colour,
}: {
  kind: Exclude<Theme["border"], "none">;
  colour: string;
}) {
  // Unique per cover, so several covers on one page don't share (and recolour) each other's pattern.
  const id = `border-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const band = TILE * 1.15;
  return (
    <svg
      viewBox="0 0 300 400"
      className="absolute inset-0 h-full w-full"
      aria-hidden
    >
      <defs>
        <pattern
          id={`${id}-p`}
          width={TILE}
          height={TILE}
          patternUnits="userSpaceOnUse"
          x="4"
          y="4"
        >
          <Shape kind={kind} colour={colour} />
        </pattern>
        <mask id={`${id}-m`}>
          <rect width="300" height="400" fill="white" />
          <rect
            x={band}
            y={band}
            width={300 - band * 2}
            height={400 - band * 2}
            fill="black"
          />
        </mask>
      </defs>
      <rect
        width="300"
        height="400"
        fill={`url(#${id}-p)`}
        mask={`url(#${id}-m)`}
      />
    </svg>
  );
}
