import type { Metadata } from "next";
import { coverFontVars } from "@/app/cover-fonts";
import SampleBook from "./SampleBook";

export const metadata: Metadata = { title: "Our sample book · Family Moments" };

export default function SamplePage() {
  return (
    <div className={`${coverFontVars} flex flex-1 flex-col`}>
      <SampleBook />
    </div>
  );
}
