/**
 * Draw it — picture styles.
 *
 * THIS IS THE ONLY PLACE STYLES ARE DEFINED.
 * To add a new style button, add one item to the array below and push.
 *
 *   id          – short, lowercase, no spaces (used in the API request)
 *   label       – text on the button
 *   emoji       – optional, shown on the button
 *   description – goes into the AI prompt (never shown to families)
 */
export const DRAW_STYLES = [
  {
    id: "watercolour",
    label: "Watercolour",
    emoji: "🎨",
    description:
      "soft watercolour painting with gentle washes of colour and visible paper texture",
  },
  {
    id: "crayon",
    label: "Crayon",
    emoji: "🖍️",
    description:
      "wax crayon drawing on paper with bold, textured strokes and bright colours",
  },
  {
    id: "comic",
    label: "Comic",
    emoji: "💥",
    description:
      "bright comic-book style with bold black outlines and flat, cheerful colours",
  },
  {
    id: "paper-cut",
    label: "Paper cut",
    emoji: "✂️",
    description:
      "layered paper-cut collage made of cut coloured-paper shapes with soft shadows",
  },
] as const satisfies readonly DrawStyle[];

export type DrawStyle = {
  id: string;
  label: string;
  emoji?: string;
  description: string;
};

export type DrawStyleId = (typeof DRAW_STYLES)[number]["id"];

export function findStyle(id: string): DrawStyle | undefined {
  return (DRAW_STYLES as readonly DrawStyle[]).find((s) => s.id === id);
}
