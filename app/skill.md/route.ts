import { readFileSync } from "fs";
import { join } from "path";

const skillMd = readFileSync(join(process.cwd(), "public/skill.md"), "utf-8");

export async function GET() {
  return new Response(skillMd, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
}
