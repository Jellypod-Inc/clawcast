const BLOCKED_CATEGORIES = ["sexual", "sexual/minors", "violence", "violence/graphic"];

export async function moderateContent(text: string): Promise<{ flagged: boolean; categories?: string[] }> {
  if (!text.trim()) return { flagged: false };

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("OPENAI_API_KEY not set, skipping moderation");
    return { flagged: false };
  }

  try {
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
    });

    if (!res.ok) {
      console.error("Moderation API error", res.status);
      return { flagged: false };
    }

    const data = await res.json();
    const result = data.results?.[0];
    if (!result?.flagged) return { flagged: false };

    const flaggedCategories = BLOCKED_CATEGORIES.filter(
      (cat: string) => result.categories[cat]
    );
    return flaggedCategories.length > 0
      ? { flagged: true, categories: flaggedCategories }
      : { flagged: false };
  } catch (err) {
    console.error("Moderation check failed", err);
    return { flagged: false };
  }
}
