import { ImageResponse } from "next/og";
import { profile } from "@/lib/content";

export const alt = `${profile.name}, ${profile.roles[0]}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#08090d", color: "#f8fafc", padding: 80, position: "relative" }}>
        <div style={{ position: "absolute", right: -90, top: 65, width: 500, height: 500, borderRadius: 500, background: "radial-gradient(circle at 35% 28%, #a9a2ff, #6657df 24%, #27245f 62%, #090b1b)" }} />
        <div style={{ position: "absolute", right: -190, top: 240, width: 700, height: 150, borderRadius: 700, border: "4px solid #22d3ee", transform: "rotate(-24deg)" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <div style={{ fontSize: 92, letterSpacing: -3 }}>{profile.name}</div>
          <div style={{ fontSize: 40, color: "#a78bfa", marginTop: 14 }}>{profile.roles.slice(0, 2).join(", ")}</div>
          <div style={{ fontSize: 30, color: "#9299aa", marginTop: 26 }}>{profile.headline}</div>
        </div>
      </div>
    ),
    size,
  );
}
