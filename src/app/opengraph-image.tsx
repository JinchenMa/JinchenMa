import { ImageResponse } from "next/og";
import { profile } from "@/content/profile";

export const alt = `${profile.name}: ${profile.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 80, background: "#f6f1e7", color: "#1d2130" }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: "#b8401f" }}>{profile.focus.join("  ·  ")}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>{profile.name}</div>
          <div style={{ fontSize: 40, marginTop: 28, lineHeight: 1.25, color: "#454a59", maxWidth: 980 }}>{profile.headline}</div>
        </div>
        <div style={{ display: "flex", width: 180, height: 10, background: "#b8401f" }} />
      </div>
    ),
    size,
  );
}
