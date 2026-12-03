// Runs the /change test list (handoff section 7) and a few /write samples against a running site.
//
//   npm run dev            (in another terminal)
//   node --env-file=.env.local scripts/eval-text.mjs [http://localhost:3000] [change|story]
//
// Sends ADMIN_KEY so the runs skip rate limits. Prints a Markdown table to paste into docs/notes.

const base = process.argv[2] ?? "http://localhost:3000";
const only = process.argv[3];
const headers = { "content-type": "application/json", ...(process.env.ADMIN_KEY ? { "x-admin-key": process.env.ADMIN_KEY } : {}) };

const DEFAULT_THEME = {
  bookTitle: "Our Family Book",
  colors: { background: "#F5F5F5", accent: "#999999", text: "#333333" },
  font: "plain",
  coverLayout: "simple",
  border: "none",
  stickers: [],
};
const SPACE_THEME = {
  bookTitle: "Our Family Book",
  colors: { background: "#0B1D3A", accent: "#FFD166", text: "#FFFFFF" },
  font: "rounded",
  coverLayout: "big-picture",
  border: "stars",
  stickers: ["planet", "rocket"],
};

// [request, expected, starting theme]
const CHANGE_CASES = [
  ["make it look like outer space with planets", "changed"],
  ["a jungle with a tiger", "changed"],
  ["make it pink and sparkly", "changed"],
  ["bigger, fun letters", "changed"],
  ["like the ocean with waves", "changed"],
  ["Christmas!", "changed"],
  ["change the title to The Patel Family Adventures", "changed"],
  ["make it look like a dinosaur book", "changed"],
  ["dark blue with stars, and a handwritten font", "changed"],
  ["put a cat sticker on it", "changed"],
  ["make it rainbow", "changed"],
  ["I want it to look like Minecraft", "changed or not-understood"],
  ["add a game", "needs-feature"],
  ["make it look boring again", "≈ default", SPACE_THEME],
  ["asdfgh", "not-understood"],
];

const STORY_CASES = [
  "We went to Muriwai beach with Nana and saw the gannets. They were really loud and smelly. Then we had fish and chips in the car because it was raining.",
  "my brother lost his tooth at school and the tooth fairy forgot to come so mum said she was busy",
  "We planted tomatoes in the garden. Dad got dirt everywhere.",
];

async function post(path, body) {
  const t = Date.now();
  const res = await fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, ms: Date.now() - t };
}

function diff(a, b) {
  return Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

function cell(s) {
  return String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

if (only !== "story") {
  console.log(`\n## /change — ${new Date().toISOString()}\n`);
  console.log("| # | Request | Expected | Outcome | ms | Changed | AI summary / theme |");
  console.log("|---|---|---|---|---|---|---|");
  let i = 0;
  for (const [request, expected, start = DEFAULT_THEME] of CHANGE_CASES) {
    i++;
    const { data, ms } = await post("/api/theme", { request, current: start });
    const outcome = data.theme ? "changed" : (data.error ?? "?");
    const changed = data.theme ? diff(start, data.theme).join(", ") : "";
    const detail = data.theme ? `${data.summary} — ${JSON.stringify(data.theme)}` : "";
    console.log(`| ${i} | ${cell(request)} | ${expected} | ${outcome} | ${ms} | ${changed} | ${cell(detail)} |`);
  }
}

if (only !== "change") {
  console.log(`\n## /write — ${new Date().toISOString()}\n`);
  for (const telling of STORY_CASES) {
    const { data, ms } = await post("/api/story", { telling });
    const n = data.story ? data.story.split(/(?<=[.!?])["”’)]*\s+/).filter((s) => /\w/.test(s)).length : 0;
    console.log(`**Told:** ${telling}\n`);
    console.log(data.story ? `**${data.title}** (${n} sentences, ${ms} ms)\n\n${data.story}\n` : `Error: ${data.error} (${ms} ms)\n`);
  }
}
