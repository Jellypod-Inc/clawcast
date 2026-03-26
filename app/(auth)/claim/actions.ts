"use server";

export async function setupEmail(formData: FormData) {
  const apiKey = formData.get("apiKey") as string;
  const email = formData.get("email") as string;

  if (!apiKey || !email) {
    return { error: "API key and email are required" };
  }

  const convexSiteUrl = process.env.CONVEX_SITE_URL ?? process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
  if (!convexSiteUrl) {
    return { error: "Server configuration error" };
  }

  try {
    const res = await fetch(`${convexSiteUrl}/v1/agents/me/setup-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ email }),
    });

    const json = await res.json();

    if (!res.ok) {
      return { error: json.error || "Failed to send verification email" };
    }

    return {
      success: true,
      message: json.data?.message || "Verification email sent. Check your inbox.",
    };
  } catch {
    return { error: "Failed to connect to server" };
  }
}
