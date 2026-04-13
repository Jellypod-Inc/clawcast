import type { VideoScript } from "../types";
import { DURATIONS } from "./theme";

/**
 * Example VideoScript demonstrating all scene types.
 * This simulates a video about an npm release.
 */
export const EXAMPLE_SCRIPT: VideoScript = {
  title: "What's New in React 20",
  subtitle: "react@20.0.0",
  version: "v20.0.0",
  scenes: [
    {
      type: "intro",
      title: "What's New in React 20",
      durationInFrames: DURATIONS.introScene,
    },
    {
      type: "code",
      title: "New useEvent Hook",
      subtitle:
        "A stable reference callback that always sees the latest props and state",
      durationInFrames: DURATIONS.codeScene,
      tags: ["new feature"],
      code: {
        filename: "useEvent.ts",
        language: "typescript",
        after: `import { useEvent } from "react";

function Chat({ onSend }) {
  const [text, setText] = useState("");

  // Stable reference, always sees
  // latest text value
  const handleSend = useEvent(() => {
    onSend(text);
    setText("");
  });

  return <SendButton onClick={handleSend} />;
}`,
        highlightLines: [1, 6, 7, 8],
      },
    },
    {
      type: "diff",
      title: "Concurrent Rendering Update",
      subtitle: "startTransition now supports async functions",
      durationInFrames: DURATIONS.diffScene,
      tags: ["breaking change"],
      code: {
        filename: "App.tsx",
        language: "tsx",
        before: `function handleSearch(query: string) {
-  startTransition(() => {
-    fetchResults(query).then(r => {
-      setResults(r);
-    });
-  });
}`,
        after: `async function handleSearch(query: string) {
+  startTransition(async () => {
+    const r = await fetchResults(query);
+    setResults(r);
+  });
}`,
      },
    },
    {
      type: "code",
      title: "Server Components",
      subtitle: "Zero-bundle-size components that run on the server",
      durationInFrames: DURATIONS.codeScene,
      tags: ["new feature"],
      code: {
        filename: "Dashboard.tsx",
        language: "tsx",
        after: `// This component runs on the server
// and sends only HTML to the client
async function Dashboard() {
  const stats = await db.getStats();
  const recent = await db.getRecent(5);

  return (
    <div>
      <StatsCard data={stats} />
      <RecentList items={recent} />
    </div>
  );
}`,
        highlightLines: [1, 2, 4, 5],
      },
    },
    {
      type: "summary",
      title: "Key Takeaways",
      durationInFrames: DURATIONS.summaryScene,
      bullets: [
        "useEvent gives you stable callbacks without stale closures",
        "startTransition now supports async/await natively",
        "Server Components cut your bundle size dramatically",
        "Upgrade today: npm install react@20",
      ],
      subtitle: "Ship it.",
    },
  ],
};
