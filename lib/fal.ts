import { fal } from "@fal-ai/client";

fal.config({
  credentials: process.env.FAL_API_KEY,
});

export type FalImageResult = {
  images: { url: string; width: number; height: number; content_type: string }[];
  seed: number;
  has_nsfw_concepts: boolean[];
  prompt: string;
};

export async function generateImage(
  prompt: string,
  opts?: {
    imageSize?: string;
    numImages?: number;
    outputFormat?: "jpeg" | "png" | "webp";
  }
): Promise<FalImageResult> {
  const result = await fal.subscribe("fal-ai/flux-2", {
    input: {
      prompt,
      image_size: (opts?.imageSize ?? "square_hd") as "square_hd",
      num_images: opts?.numImages ?? 1,
      output_format: opts?.outputFormat ?? "png",
      enable_safety_checker: true,
    },
  });
  return result.data as FalImageResult;
}

export { fal };
