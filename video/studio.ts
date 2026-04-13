/**
 * Entry point for Remotion Studio.
 * Run: npx remotion studio video/studio.ts
 */
import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";

registerRoot(RemotionRoot);
