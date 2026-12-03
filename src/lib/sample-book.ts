// The static sample book on /sample. Content is written here by hand.
//
// PLACEHOLDER (2026-12-03): the text below is filler. Replace it with the team's own real story,
// and put Hengyu's /draw pictures in public/sample/ (e.g. public/sample/page-1.jpg).
// Never use any real child's name, face or details.

import type { Theme } from "@/lib/theme";

export type SamplePage = {
  /** Path under public/, e.g. "/sample/page-1.jpg". Leave out to show a placeholder box. */
  image?: string;
  text: string;
};

export const SAMPLE_COVER: Theme = {
  bookTitle: "Our Day at the Beach",
  colors: { background: "#D4E6F0", accent: "#2F6F8F", text: "#1C1A17" },
  font: "storybook",
  coverLayout: "big-picture",
  border: "waves",
  stickers: ["sun", "fish"],
};

export const SAMPLE_PAGES: SamplePage[] = [
  { text: "Placeholder page 1. One or two short sentences go here." },
  { text: "Placeholder page 2. One or two short sentences go here." },
  { text: "Placeholder page 3. One or two short sentences go here." },
  { text: "Placeholder page 4. One or two short sentences go here." },
  { text: "Placeholder page 5. One or two short sentences go here." },
];
