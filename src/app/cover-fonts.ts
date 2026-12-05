// Cover fonts for Change it and the sample book. next/font downloads them at build time and serves them
// from our own site, so nothing loads from Google during the workshop.
import { Caveat, Fredoka, Lora } from "next/font/google";

const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"] });
// Italic too: the home page sets "Flat Bush Library" in Lora italic.
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], style: ["normal", "italic"] });

/** Put on a wrapper element so <Cover> can use the font variables. */
export const coverFontVars = `${caveat.variable} ${fredoka.variable} ${lora.variable}`;
