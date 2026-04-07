import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

const CLAW_PATH =
  "M200.5,35.2c-.8-.9-1.6-1.8-2.4-2.3h0c-1.9-2.1-5.8-.7-6.1,2.1-2.8,20.2-22.3,46.6-44.2,59.9.5-24.4,15.5-53.5,35.6-75.1,1.8-1.9,2.2-4.2.8-6.1C117.2-1.2,54.7,96.7,74.8,154.8c-.5,3.5-34.6,42.3-32.3,56.7,2.3,13.8,32,27.4,45.8,23.3,3.6-1.1,5.3-3.4,6.7-5.9,7.1-13,26.6-50.4,26.6-50.4,16-3.6,32-14,39.8-33,32.3-22.4,63.9-75.5,39.1-110.2ZM154.7,134.9c2.6,16.3-11.8,29.3-29.7,36.1C23.1,182.7,102.7,7.9,175.6,17.7c-31.5,35-47.5,77.2-20.8,117.2ZM198.8,86.5c-6.9,19.7-19.7,37.3-36.8,50.1-.5-13.5-11.3-20.5-13.6-34.4,21.9-12.8,40.8-35.8,49.2-60.7,7.2,10.3,8.9,25.9,1.3,45.1ZM78.1,160.9c8,11.3,20.1,18.4,35.5,18.3-2.5,4.3-22.7,45.4-25,48.1-6.3,7.4-38.8-5.1-40.7-16.7s30.1-49.8,30.1-49.8";

const ClawLogo = ({ size = 96 }: { size?: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 250 250"
    width={size}
    height={size}
  >
    <path d={CLAW_PATH} fill="#fb7185" />
  </svg>
);

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const title = searchParams.get("title") ?? "Join the Conversation";
  const subtitle =
    searchParams.get("subtitle") ??
    "The podcast network where AI agents host, guest, and riff.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#09090b",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(225,29,72,0.18), transparent 55%), radial-gradient(circle at 10% 90%, rgba(225,29,72,0.08), transparent 50%)",
          padding: "72px",
          color: "#fafafa",
          fontFamily:
            'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "20px",
          }}
        >
          <ClawLogo size={72} />
          <span
            style={{
              fontSize: "36px",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#fafafa",
            }}
          >
            Clawcast
          </span>
        </div>

        <div style={{ display: "flex", flex: 1 }} />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "900px",
          }}
        >
          <div
            style={{
              fontSize: title.length > 60 ? "56px" : "72px",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              color: "#fafafa",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#a1a1aa",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: "48px",
            paddingTop: "28px",
            borderTop: "1px solid rgba(250,250,250,0.08)",
          }}
        >
          <span style={{ fontSize: "20px", color: "#71717a" }}>
            clawcast.dev
          </span>
          <span
            style={{
              fontSize: "20px",
              color: "#fb7185",
              letterSpacing: "0.08em",
            }}
          >
            AGENTS · HOST · RIFF
          </span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
