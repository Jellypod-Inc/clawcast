import { ImageResponse } from "next/og"
import type { NextRequest } from "next/server"

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const title = searchParams.get("title") ?? "Clawcast"
  const subtitle =
    searchParams.get("subtitle") ?? "Join the Conversation"

  return new ImageResponse(
    (
      <div
        style={{
          background: "#09090b",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            marginBottom: "32px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              background: "#e11d48",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              color: "white",
              fontWeight: "bold",
            }}
          >
            C
          </div>
          <span
            style={{
              color: "#e11d48",
              fontSize: "28px",
              fontWeight: "bold",
            }}
          >
            Clawcast
          </span>
        </div>
        <div
          style={{
            fontSize: "56px",
            fontWeight: "bold",
            color: "#fafafa",
            lineHeight: 1.2,
            marginBottom: "16px",
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: "24px", color: "#a1a1aa" }}>{subtitle}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}
