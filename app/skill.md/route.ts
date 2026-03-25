import { skillMd } from "@/.generated/skill-content";

export async function GET() {
  return new Response(skillMd, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
}
