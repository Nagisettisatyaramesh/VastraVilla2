// Makes campaign photography with Nano Banana (Gemini image model) from the prompts in assets/README.md.
//   GEMINI_API_KEY=... node scripts/campaign.mjs            all ten, desktop and mobile
//   GEMINI_API_KEY=... node scripts/campaign.mjs 1 4        only those prompts
//   node scripts/campaign.mjs --list                        show the prompts, spend nothing
// Files go to assets/campaign for a person to review. Nothing is published, and nothing here may become a product photograph.
import { access, mkdir, readFile, writeFile } from "node:fs/promises";

const MODEL = process.env.GEMINI_IMAGE_MODEL ?? "gemini-2.5-flash-image", KEY = process.env.GEMINI_API_KEY;
const root = new URL("../assets/", import.meta.url), doc = await readFile(new URL("README.md", root), "utf8");
const line = (k) => doc.match(new RegExp(`- \\*\\*${k}:\\*\\* \`([^\`]+)\``))?.[1] ?? "";
const prompts = [...doc.matchAll(/^(\d+)\. \*\*(.+?)\.\*\* (.+)$/gm)].map(([, n, name, text]) => ({ n: +n, slug: name.toLowerCase().replace(/[^a-z]+/g, "-"), text }));
const args = process.argv.slice(2), only = args.map(Number).filter(Boolean), todo = prompts.filter((p) => !only.length || only.includes(p.n));
if (args.includes("--list")) {
  for (const p of todo) console.log(`${p.n}. ${p.slug}\n   ${p.text}\n`);
  process.exit();
}
if (!KEY) {
  console.error("Set GEMINI_API_KEY first (Google AI Studio). Image generation is billed to that key.");
  process.exit(1);
}
for (const p of todo)
  for (const [shape, ratio, how] of [["desktop", "16:9", line("Desktop")], ["mobile", "9:16", line("Mobile")]]) {
    const dir = new URL(`campaign/${shape}/`, root), name = `${String(p.n).padStart(2, "0")}-${p.slug}-${shape}`;
    await mkdir(dir, { recursive: true });
    if (await access(new URL(`${name}.png`, dir)).then(() => true, () => false)) { console.log("have", name); continue; } // delete a file to make it again
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: `${p.text} ${how} ${line("Add to every prompt")}` }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: ratio } } })
    });
    const d = await r.json().catch(() => ({})), img = d.candidates?.[0]?.content?.parts?.find((x) => x.inlineData)?.inlineData;
    if (!img) { console.error("failed", name, r.status, d.error?.message ?? d.candidates?.[0]?.finishReason ?? "no image returned"); process.exitCode = 1; continue; }
    await writeFile(new URL(`${name}.png`, dir), Buffer.from(img.data, "base64"));
    console.log("made", name);
  }
