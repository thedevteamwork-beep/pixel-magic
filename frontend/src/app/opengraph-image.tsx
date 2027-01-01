import { ImageResponse } from "next/og";

export const alt = "Pixel Magic — AI image and video studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview picture shown when a Pixel Magic link is shared. It covers every page without its own. */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 90px",
        color: "#ffffff",
        background: "linear-gradient(135deg, #0b0b12 0%, #1b1240 55%, #3b1d6e 100%)",
      }}
    >
      <div style={{ fontSize: 34, opacity: 0.8, display: "flex" }}>Pixel Magic</div>
      <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05, marginTop: 24, display: "flex" }}>
        AI Image &amp; Video Studio
      </div>
      <div style={{ fontSize: 34, opacity: 0.75, marginTop: 32, display: "flex" }}>
        Create images, animate them, upscale, and make product ads.
      </div>
    </div>,
    size,
  );
}
