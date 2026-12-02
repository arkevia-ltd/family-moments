import type { Metadata } from "next";
import { DRAW_STYLES } from "@/lib/draw-styles";
import DrawClient from "./DrawClient";

export const metadata: Metadata = { title: "Draw it · Family Moments" };

export default function DrawPage() {
  // Only id/label/emoji go to the browser; prompt descriptions stay on the server.
  const styles = DRAW_STYLES.map(({ id, label, emoji }) => ({ id, label, emoji }));
  return <DrawClient styles={styles} />;
}
