import type { Metadata } from "next";
import { coverFontVars } from "@/app/cover-fonts";
import ChangeClient from "./ChangeClient";

export const metadata: Metadata = { title: "Change it · Family Moments" };

export default function ChangePage() {
  return (
    <div className={`${coverFontVars} flex flex-1 flex-col`}>
      <ChangeClient />
    </div>
  );
}
