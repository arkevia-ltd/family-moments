import type { Metadata } from "next";
import WriteClient from "./WriteClient";

export const metadata: Metadata = { title: "Write it · Family Moments" };

export default function WritePage() {
  return <WriteClient />;
}
