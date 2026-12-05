// The static sample book on /sample. Content is written here by hand.
//
// Story: direction A ("the seagull stole our chips"), chosen 2026-12-05. Pictures drawn by Hengyu with /draw
// (Paper cut style) and kept in public/sample/. Never use any real child's name, face or details.

import type { Theme } from "@/lib/theme";

export type SamplePage = {
  /** Path under public/, e.g. "/sample/page-1.jpg". Leave out to show a placeholder box. */
  image?: string;
  text: string;
};

export const SAMPLE_COVER: Theme = {
  bookTitle: "The Day a Seagull Stole Our Chips",
  colors: { background: "#D4E6F0", accent: "#2F6F8F", text: "#1C1A17" },
  font: "storybook",
  coverLayout: "big-picture",
  border: "waves",
  stickers: [], // the cover picture already has a sun; emoji stickers would sit on top of it
};

/** Drawn with /draw (Paper cut style). */
export const SAMPLE_COVER_PICTURE = "/sample/cover.webp";

export const SAMPLE_PAGES: SamplePage[] = [
  { image: "/sample/page-1.webp", text: "It was sunny on Saturday, so Mum took us to the beach." },
  { image: "/sample/page-2.webp", text: "We built the biggest sandcastle ever. It had four towers!" },
  { image: "/sample/page-3.webp", text: "Then Mum bought fish and chips for lunch." },
  { image: "/sample/page-4.webp", text: "Whoosh! A cheeky seagull swooped down. Where did my chip go?" },
  { image: "/sample/page-5.webp", text: "We laughed so much. Next time, we’ll eat in the car!" },
  { image: "/sample/page-6.webp", text: "We’ll come back next weekend. But we’ll keep an eye on the seagulls." },
];
