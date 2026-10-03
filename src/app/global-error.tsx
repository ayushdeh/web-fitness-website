"use client";

/**
 * The whole site failed to render (the layout could not load the standings).
 * This replaces the layout, so it carries its own colours and no site styles.
 */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100svh", display: "grid", placeItems: "center", background: "#fff6e0", color: "#1b1340", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 24 }}>
        <title>Tilt · Winter Arc-ade</title>
        <main style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 40, margin: 0 }}>Tilt</h1>
          <p style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.35 }}>The scoreboard did not load. Your steps are safe: nothing is lost.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ font: "inherit", fontWeight: 800, minHeight: 48, padding: "0 22px", borderRadius: 14, border: "3px solid #1b1340", background: "#ffd23f", color: "#1b1340", boxShadow: "0 4px 0 #1b1340", cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
