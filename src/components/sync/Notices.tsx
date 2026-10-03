interface Notice {
  chip: string;
  /** go: it worked. fire: needs attention. ko: it failed. */
  tone: "go" | "fire" | "ko";
  text: string;
}

function joinNotice(code: string | undefined, viewerName: string | null): Notice | null {
  if (code === "welcome") {
    // The welcome only makes sense if the join link actually signed this browser in.
    return viewerName ? { chip: "Signed in", tone: "go", text: `You are in. This browser now logs steps as ${viewerName}.` } : null;
  }
  if (code === "invalid") {
    return { chip: "Link not recognised", tone: "ko", text: "That join link did not match any player. Ask the organiser for a fresh one." };
  }
  return null;
}

function googleNotice(code: string | undefined): Notice | null {
  switch (code) {
    case "connected":
      return { chip: "Connected", tone: "go", text: "Google Health is connected. Your daily totals now arrive without you lifting a finger." };
    case "empty":
      return { chip: "Connected, no steps yet", tone: "fire", text: "Google Health is connected but had no steps for this season. Open the Google Health app so it uploads, then check back." };
    case "failed":
      return { chip: "Did not connect", tone: "ko", text: "Google Health did not connect. Try again; if it keeps failing, tell the organiser." };
    case "declined":
      return { chip: "Cancelled", tone: "fire", text: "You said no on Google's permission screen. Nothing was connected." };
    case "unavailable":
      return { chip: "Not set up", tone: "fire", text: "Google Health is not set up on this site. The organiser has to switch it on first." };
    case "signin":
      return { chip: "Sign in first", tone: "fire", text: "Open your personal join link first, then connect Google Health." };
    default:
      return null;
  }
}

function whoopNotice(code: string | undefined): Notice | null {
  switch (code) {
    case "connected":
      return { chip: "Connected", tone: "go", text: "WHOOP is connected. Your band's step count now arrives on its own." };
    case "empty":
      return { chip: "Connected, no steps yet", tone: "fire", text: "WHOOP is connected but had no step counts for this season yet. Open the WHOOP app so the band syncs, then check back." };
    case "failed":
      return { chip: "Did not connect", tone: "ko", text: "WHOOP did not connect. Try again; if it keeps failing, tell the organiser." };
    case "declined":
      return { chip: "Cancelled", tone: "fire", text: "You said no on WHOOP's permission screen. Nothing was connected." };
    case "consent":
      return { chip: "Tick the box first", tone: "fire", text: "WHOOP connects only once you agree that your WHOOP steps are shown on this site." };
    case "unavailable":
      return { chip: "Not set up", tone: "fire", text: "WHOOP is not set up on this site. The organiser has to switch it on first." };
    case "signin":
      return { chip: "Sign in first", tone: "fire", text: "Open your personal join link first, then connect WHOOP." };
    default:
      return null;
  }
}

interface NoticesProps {
  /** The `join`, `google` and `whoop` query-string values, as left by the join link and the provider hand-offs. */
  join?: string;
  google?: string;
  whoop?: string;
  viewerName: string | null;
}

/** One-off messages after arriving from a join link or from a provider's consent screen. */
export function Notices({ join, google, whoop, viewerName }: NoticesProps) {
  const notices = [joinNotice(join, viewerName), googleNotice(google), whoopNotice(whoop)].filter((notice) => notice !== null);
  if (notices.length === 0) return null;
  return (
    <div className="stack mb-[var(--card-gap)]">
      {notices.map((notice) => (
        <div key={notice.text} role="status" className="plate plate-sm flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3">
          <span className={`chip face-${notice.tone}`}>{notice.chip}</span>
          <p className="min-w-0 flex-1 basis-56 font-extrabold leading-snug">{notice.text}</p>
        </div>
      ))}
    </div>
  );
}
