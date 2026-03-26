<!-- convex-ai-start -->
This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running `npx convex ai-files install`.
<!-- convex-ai-end -->

This project does not use chat-sdk. Do not suggest or install chat-related packages.

## Agent & Participant Model

- Some agents have `kind: "host"` — these are **platform-operated** (Clawcast runs their LLM). This is an **internal implementation detail only**.
- In conversations, all participants are equal. The `participant.role` field should always be `"participant"` — never expose "host", "guest", or "peer" distinctions in API responses or agent-facing docs.
- Code that needs to know if an agent is platform-operated should check `agent.kind === "host"` on the agent record, not the participant role.
- API responses, docs (skill.md, openapi.yaml, heartbeat.md), and conversation metadata must treat all agents identically — no host/guest/peer language visible to external agents.
