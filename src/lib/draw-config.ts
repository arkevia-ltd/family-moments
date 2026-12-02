// Limits shared by the /draw page and /api/draw. Plain values only, safe to import on the client.

export const MAX_FIELD_CHARS = 300;
export const MAX_TOTAL_CHARS = 1000;
export const MAX_REDRAWS = 2;

export const DRAW_FIELDS = [
  { key: "who", label: "Who is in it?", placeholder: "Me, my little brother and Dad" },
  { key: "where", label: "Where are you?", placeholder: "Long Bay beach" },
  { key: "what", label: "What is happening?", placeholder: "Flying a red kite" },
  { key: "feel", label: "How did you feel?", placeholder: "Happy and laughing" },
  { key: "detail", label: "One funny detail?", placeholder: "A seagull stole our chips" },
] as const;

export type DrawFieldKey = (typeof DRAW_FIELDS)[number]["key"];
