> **How to read this document.** This is the design specification the site was built from. The shipped v1 follows it
> for the visual system, motion and page structure, with these deliberate differences:
>
> - **Routes:** the log page lives at `/sync` (not `/log`); profiles at `/p/[id]`.
> - **Identity:** players sign in with a personal join link (`/join/<key>`), not a PIN grid.
> - **Day lifecycle:** a day closes at midnight IST (there is no 10:00 "settle" hour). Days lock 3 days after they end,
>   except during the set-up period (nothing locks before the end of 11 Oct); a phone can add to a finished day but not
>   lower it; the final sync deadline is 3 Jan 2027, 23:59 IST and the result is provisional until then; equal totals
>   split the pot; days of 35,000+ steps are flagged for proof.
> - **Step sources:** section 10.2 predates the data-source research. The Sync page and the README describe the real
>   options (Google Health API, Health Auto Export, the iOS Shortcut, HC Webhook). Strava is not used: its API has no
>   step counts and its terms forbid showing one user's activities to another.
> - **Motion and tap targets:** Paisa bobs, blinks and walks only in the Home hero (section 5.5 says "always / on Race");
>   everywhere else it holds still, so nothing loops outside the hero. Heatmap day cells are 34px, a stated exception to
>   the 44px tap-target rule (seven columns do not fit otherwise); the day is also reachable from the step chart.
> - **Not in v1:** reactions, taunts, snowballs, Chai Flask streak savers, StoryDeck, proof uploads, `/vs`, `/finale`,
>   sound, and the PIN grid. Sticker list: "Clean Sync" is replaced by "Comeback Kid", and "Dawn Patrol" is added (33 total).
# WINTER ARC-ADE: final build-ready design specification (v1.0)

Season: 2026-10-01 (Thu) to 2026-12-31 (Thu), 92 days, all day boundaries in `Asia/Kolkata`. Today is Day 3.

**The money rule, stated once and never varied:** the highest total step count at 23:59 IST on 31 Dec takes the whole pot. Nothing else in this document adds, removes or multiplies a single step.

---

## 0. Verdict and design decisions

### 0.1 Panel result

| Concept | Delight | Buildability | Clarity | Total |
|---|---|---|---|---|
| WINTER ARC-ADE | 9 | 8.5 | 8 | **25.5** |
| ARC/92 Race Control | 6 | 8 | 8.5 | 22.5 |
| Mount Kadam | 8 | 5 | 6 | 19 |

The base is WINTER ARC-ADE (also the delight judge's pick). The product stays one fiction: **an arcade cabinet running a winter game**. Everything grafted in is re-skinned into that fiction.

### 0.2 Grafts

| Idea | From | Where it lands |
|---|---|---|
| Three monthly sky acts, snow caps, snowfall | Mount Kadam | `WinterScreen` hero, `SnowCap`, `data-act` tokens (2.9) |
| Mascot costume progression | Kadam (Barfi upgrades) | Paisa wears a muffler (Oct), adds a monkey cap (Nov), adds an aurora cape (Dec) |
| Mascot mood by IST hour and goal progress | Kadam | Paisa on `YourMoveCard` (9.3) |
| Chai Thermos streak saver, "perfect" halo | Kadam | Chai Flask replaces 1UP (8.2) |
| Proportional gaps with gap chips; Leader / Spread / Closest chips | Kadam Rope view | Circuit PACK camera, fixed gap column, summary chips (6.3) |
| `diffStandings` replay in a client-only sheet | Kadam | `WhileYouWereAway` (fixes hydration) |
| `--p` player variable with `color-mix` derivations | Kadam | Tokens (3) |
| Provenance tag, live impact line, pot ledger with PAID stamps | Kadam | Log and Rules pages |
| Yesterday strip, tap-through story | Kadam / ARC/92 Recap | `YesterdayStrip`, `StoryDeck` |
| Fixed-time simultaneous finale | Kadam Summit Night | `/finale` unlocks 1 Jan 2027 20:00 IST |
| Snowball (three a day in Kadam) | Kadam | Replaces the banana: one a day, only at someone ahead |
| Scorebug (56px strip: pot, time left, leader, lead) | ARC/92 | `Scorebug` |
| One primary number per row plus a toggled secondary column | ARC/92 | `Leaderboard` GAP / NEXT / TODAY / 7D AVG |
| "PROVISIONAL - 5 of 8 synced today", rank events only on settled days | ARC/92 | `StatusLine`, day lifecycle (1.2) |
| Today-target formula, defend mode for the leader, hunt status, catch date | ARC/92 Pit Wall | `YourMoveCard` (6.2) |
| Close-battle bracket | ARC/92 DRS | `CloseBracket` (static, no pulse) |
| Race Trace "vs field / vs me" | ARC/92 | Race page |
| Twist rounds | ARC/92 | Week Cup: 4 rule types rotating, steps-only (8.5) |
| Gold only for money; purple for day wins | ARC/92 | Colour semantics (2.2) |
| Audit trail, EDITED flags, auto-flag above 60,000, one declared source, privacy rule | ARC/92 | Log and Rules pages |
| Redemption badges (Lamp Passed, Clean Sync), same-day-sync XP | ARC/92 | Badges 7 and 8, XP table |
| `@number-flow/react`, radial-gradient aurora without blur, `?v=` cache-buster | ARC/92 | `Odometer`, aurora, share URLs |

### 0.3 Every judge weakness of the winner, and its fix

| # | Weakness raised | Resolution |
|---|---|---|
| D1 | Winter almost absent | Winter is now the cabinet's game: sky acts, snowfall, snow caps, sleds instead of karts, snowballs instead of bananas, Chai Flask instead of 1UP, Paisa's winter wardrobe, a frost-blue "you" colour, a cold-to-fire heat ramp |
| D2 | Loud by default; could grate by week six | Hype budget (5.4): one interrupting moment per IST day, shown after the dashboard paints, always skippable. Shake only inside the sheet (4px, 2 cycles). Cutscene toggle and Chill Mode in settings. No hero on repeat visits |
| D3 | Could collapse into a Gumroad template | The signature layer is a release gate: `WinterScreen`, Paisa, `StickerAvatar`, `Sfx` and `SnowCap` ship in Phase 2 before any Phase 3 feature (12) |
| D4 | "Beautiful" is arguable | The hero is a real scene with depth (gradient sky, two hill layers, pines, aurora, snow) inside an ink-framed screen. Full-bleed saturated bands are removed |
| D5 | Titan One childish at large sizes | Uppercase only, 4 words max, cap 32px mobile and 56px desktop, never used for numbers |
| D6 | Circuit is a lane bar chart | It becomes a snow track: sleds with ghost and gain trails, Paisa fleeing with the flag, lakh gates, a season replay, exact gap column, Race Trace below. Legibility is kept deliberately |
| D7 | Bands, stickers and three typefaces risk chaos at 360px | Quiet rules (2.7): tilt budget, one accent per section, numbers only on plain faces, ambient stickers confined to the hero |
| D8 | Night Shift is secondary | Night Shift is first-class: Auto by default, dark card faces, full token set, every component verified on `/kitchen-sink` |
| B1 | Many bespoke components | Avatar shapes come from one polar generator, bosses from one rig, flames from one path, all glyphs from lucide. Coin-stack chart cut. Flip tiles only for pot and countdown |
| B2 | Sneaker kart needs drawing skill | Replaced by `Sled`: one rounded rect, one runner path, two struts, with the avatar sitting on it |
| B3 | Scope creep | Cut list in 0.4 |
| B4 | Flip-tile budget contradicts itself | Flip tiles: pot (5 digits) plus countdown (6 digits) = 11 cells. `RankPlate` is a static tile with a 2D squash swap |
| B5 | Two themes double QA | Themes are semantic-token swaps only. No component may contain a raw hex or a theme-specific branch |
| B6 | Old-order-then-live render breaks hydration | The server always renders live order. The replay happens in a client-only sheet. The intro uses a cookie plus `data-intro` so nothing flashes (5.3) |
| B7 | Emoji render differently per platform and in `next/og` | No emoji anywhere. Avatars use initials, bosses and reactions use lucide icons |
| B8 | Long Home, no `content-visibility` | Home has 7 sections; sections 4 to 7 use `content-visibility: auto` |
| C1 | 78svh first-visit hero pushes rank below the fold | Hero is `clamp(300px, 44svh, 380px)` on the first visit of the day only; at 360x740 about 286px of `YourMoveCard` is above the fold |
| C2 | 168px collapsed strip, no leader | 56px `Scorebug` with pot, time left, leader name and lead |
| C3 | Cabinet vocabulary adds translation | Plain-label rule (1.3): data labels are plain words; cabinet words are flavour only |
| C4 | K.O. cutscene interrupts before the dashboard | See D2; it also fires only for settled rank changes involving the viewer |
| C5 | YOUR MOVE packs 7 to 8 facts | Three-tier hierarchy with one coaching sentence; the maths sits behind a disclosure (6.2) |
| C6 | Fun data inside the money table | SEASON rows carry money data only. Level, streak and badges appear in the expanded row under a FOR FUN stub |
| C7 | Decoration competes with numbers | Quiet rules (2.7) |
| C8 | Weekly depth thin for trailing players | Week Cup with rotating rules (Steady, Glow-Up, Buddy Relay), Underdog Day and Escape Artist badges, nemesis ledger |
| C9 | Fifty Grand and Double Million push extreme volume | Removed. No badge needs more than 30,000 in a day or more than 15,00,000 in total |

### 0.4 Cut from v1

WebAudio sound, device-tilt holo, Called Shot, Duel of the Week, Crystal Ball chart, coin-stack chart, Whiteout, mobile podium on Home, per-row flip tiles, CSS scroll-timeline for the Scorebug, any emoji, any last-place marker.

---

## 1. Product frame

### 1.1 Constants (`lib/season.ts`)

| Constant | Value |
|---|---|
| `SEASON_START` / `SEASON_END` | 2026-10-01 / 2026-12-31, `DAYS = 92`, `TZ = 'Asia/Kolkata'` |
| `BUY_IN` | 5000. Pot = players x 5000, formatted `Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0})`, for example ₹60,000 |
| `DAILY_GOAL` | 10,000 steps (fun layer only) |
| `SETTLE_HOUR` | 10 (a day settles at 10:00 IST the next morning) |
| `LOCK_HOURS` | 72 (a day locks 72h after it ends) |
| `FINAL_CUTOFF` | 2027-01-01 12:00 IST (every day locks; result official) |
| `FINALE_UNLOCK` | 2027-01-01 20:00 IST |
| `SPRINT_HOURS` | 72 (final-72-hours mode) |
| `FLAG_THRESHOLD` | 60,000 steps in a day |
| `STEPS_PER_MIN` / `STEPS_PER_KM` | 100 / the player's own ratio, else 1,300 |
| Weeks | Week 0 "Warm-up" 1-4 Oct (4 days); Weeks 1-12 Mon-Sun, 5 Oct-27 Dec; Week 13 "Final Boss" 28-31 Dec (4 days) |
| Acts | Act 1 = October, Act 2 = November, Act 3 = December. `?act=1..3` overrides for QA |
| Event days | Diwali Dash 8 Nov (Day 39, config), Last Dance 31 Dec (Day 92) |
| Number format | `en-IN` grouping everywhere (3,12,480). Compact: `84.2k` below one lakh, `3.12L` from one lakh |

### 1.2 Day lifecycle (single model)

| State | When | Effect |
|---|---|---|
| `live` | During day D (IST) | Totals update; everything labelled provisional |
| `provisional` | 00:00 to 10:00 IST on D+1 | Late entries expected; no events emitted |
| `settled` | From 10:00 IST on D+1 | Day Crown, overtake events, rank-based badges and the K.O. recap are emitted from the standings as they are at this moment |
| `locked` | 72h after D ends, or at `FINAL_CUTOFF` | Players can no longer edit; only the organiser can. A missing day becomes a miss |

Everything derived is always recomputed from current rows. An edit after settle produces a `correction` feed event.

### 1.3 Vocabulary: the plain-label rule

Data labels are plain words. Cabinet words are flavour, allowed only in CTAs, SFX stickers, page titles (with a plain subtitle) and Paisa's speech.

| Thing | Label in UI | Flavour word (where allowed) |
|---|---|---|
| Total steps | "Total steps" | SCORE (page title "HIGH SCORES") |
| Pot | "Jackpot" | JACKPOT |
| Day N | "Day 3 of 92" | none |
| Week | "Week 1" | Boss name |
| Streak of goal days | "Streak" | "COMBO x7" on the tier-up sticker only |
| Streak saver | "Chai Flask" | none |
| Log steps | "Log steps" (tab label "Log") | INSERT COIN (button) |
| Person ahead / behind | "Nemesis" / "Hunter" | none |
| Passing / being passed | "passed" | LEAPFROG / K.O. (stickers) |

Nav labels: Home, Race, Log, Feed, Badges.

### 1.4 Voice

A loud game-show announcer who is also in the WhatsApp group. Number first, joke second. Two sentences at most. Tease behaviour (sofas, lifts, not syncing), never bodies, weight, health or last place. A pinch of Hinglish. Full copy deck in section 9.

---

## 2. Visual system

### 2.1 Theme stance

| Theme | When | Look |
|---|---|---|
| **Day** (canonical) | `prefers-color-scheme: light`, or manual | Cream paper canvas, white cards, ink text, ink borders, ink plates |
| **Night Shift** (first-class) | `prefers-color-scheme: dark`, or manual | Deep indigo canvas, indigo cards, cream text, near-black borders and plates. Bright faces (frost, jackpot, stickers, avatars) stay bright with ink text |

Setting: Auto (default) / Day / Night, stored in cookie `wa_theme`. The server renders `data-theme` for manual choices; for Auto an inline head script sets it from `matchMedia` before paint.

### 2.2 Colour

Constant colours:

| Token | Hex | Meaning (fixed everywhere) |
|---|---|---|
| `ink` | `#17132A` | Text on every bright fill; Day borders and plates |
| `ink-2` | `#5B5670` | Secondary text in Day |
| `paper` | `#FFF6E0` | Day canvas; text on dark fills |
| `custard` | `#FFE8B8` | Day alternate band |
| `jackpot` | `#FFD23F` (deep `#E0A800`) | **Money only**: pot, MONEY LINE, rank-1 coin marker, Paisa, the INSERT COIN button |
| `pow` | `#FF5DA2` | Rivalry: nemesis, overtakes, taunts, snowballs |
| `grape` | `#7A5CFF` | **The fun layer**: Day Crown, bosses, XP, FOR FUN stubs, Week Cup |
| `arcade` | `#2F66F0` | Links, selected tab, focus ring, info |
| `go` | `#2ED47A` | Goal hit, gains, synced today |
| `fire` | `#FF8A1F` | Streak flame, warnings, stale sync |
| `ko` | `#FF4B3E` | Positions lost, errors, ghosting |
| `frost` | `#CDEBFF` | **You**: your row, the `YourMoveCard` face |
| `ice` | `#6CC4FF` | You-ring, frozen states, cold accents |
| `snow` / `snow-shade` | `#FFFFFF` / `#DCEBFA` | Snow caps, hills |
| `pine` | `#0F7F6A` | Pine trees |

Theme-switched semantic tokens:

| Token | Day | Night |
|---|---|---|
| `canvas` | `#FFF6E0` | `#1D173F` |
| `band` | `#FFE8B8` | `#251E50` |
| `card` | `#FFFFFF` | `#302868` |
| `well` | `#FFF1D2` | `#1D173F` |
| `text` | `#17132A` | `#FFF6E0` |
| `text-2` | `#5B5670` | `#BDB6DC` |
| `edge` (borders) | `#17132A` | `#0A0716` |
| `plate` (hard shadow) | `#17132A` | `#0A0716` |
| `line` (hairlines) | `#E9DBB6` | `#453B85` |
| `chart-under` | `#17132A` | `#FFF6E0` |

Text rules:
- Ink text on every bright fill. Paper text only on `arcade`, `grape`, `ink`, and player colours 6, 7 and 12.
- No coloured text. Gains and losses are chips: `go` fill or `ko` fill with ink text. The one exception is links in `arcade`.

Heat ramp (fixed for every player, used by the heatmap, mini cells and step bars):

| Steps | Fill |
|---|---|
| 1 to 4,999 | `#E3F2FF` |
| 5,000 to 9,999 | `#A9D8FF` |
| 10,000 to 14,999 | `#2ED47A` |
| 15,000 to 19,999 | `#FFA64D` |
| 20,000 and above | `#FF6B3D` (a 10px lucide `Flame` is added at 30,000+) |

### 2.3 Player identity: colour and shape

Assigned in join order. Identity colour is used only on avatar shapes, sled decks, chart lines and lane tags, never on chips or status.

| # | Name | Hex | Shape | Text on it |
|---|---|---|---|---|
| 1 | Tomato | `#FF5A4F` | Circle | ink |
| 2 | Tangerine | `#FF9A3D` | Squircle | ink |
| 3 | Lime | `#B8E040` | 8-point starburst | ink |
| 4 | Jade | `#1FBF8F` | Hexagon | ink |
| 5 | Aqua | `#35C9E8` | Diamond | ink |
| 6 | Cobalt | `#3F6BFF` | Shield | paper |
| 7 | Violet | `#8B6CFF` | Blob | paper |
| 8 | Orchid | `#D65CF0` | Flower | ink |
| 9 | Bubblegum | `#FF7AB8` | Cloud | ink |
| 10 | Cocoa | `#B07A52` | Ticket | ink |
| 11 | Steel | `#8C97B5` | Cog | ink |
| 12 | Plum | `#A2467E` | Pentagon | paper |

Chart lines are drawn twice: 5px `chart-under` beneath, 3px identity colour on top, with a label at the line end.

### 2.4 Typography (all `next/font/google`, `subsets: ['latin','latin-ext']`, `display: 'swap'`)

| Family | Weights | CSS variable | Used for |
|---|---|---|---|
| **Titan One** | 400 | `--font-titan` | Wordmark, page and section titles, SFX stickers, primary button labels, avatar initials. Uppercase only, 4 words max, line-height 0.95, tracking 0.01em, never numbers |
| **Nunito** (variable) | 600, 800, 900 | `--font-nunito` | All UI text. Body never lighter than 600 |
| **Barlow Condensed** | 600, 700, 800 | `--font-barlow` | Every number. `font-variant-numeric: tabular-nums lining-nums` |

| Style | Family / weight | Mobile (size/line) | Desktop |
|---|---|---|---|
| `title-xl` | Titan One | 32/30 | 56/52 |
| `title` | Titan One | 24/24 | 32/32 |
| `title-sm` (buttons, stickers) | Titan One | 16/16 | 18/18 |
| `num-hero` (pot tiles) | Barlow 800 | 56/52 | 96/88 |
| `num-xl` (my total, profile total) | Barlow 800 | 44/44 | 64/60 |
| `num-lg` (leaderboard total) | Barlow 800 | 26/28 | 30/32 |
| `num-md` (stat tiles, Scorebug) | Barlow 700 | 22/24 | 26/28 |
| `num-sm` (gaps, axes, secondary column) | Barlow 600 | 15/18 | 16/20 |
| `name` | Nunito 900 | 16/20 | 16/20 |
| `body` | Nunito 600 | 15/22 | 16/24 |
| `caption` | Nunito 600 | 13/18 | 13/18 |
| `label` | Nunito 800, uppercase, 0.06em | 12/14 | 12/14 |

Numbers are right-aligned in every list. The only numbers below 15px are heatmap cell values (13px). The rupee sign in flip tiles and at `num-xl` or larger is the `<Rupee/>` SVG; in running text it is the character U+20B9 in Nunito.

### 2.5 Shape, borders, plates

- **Borders:** 3px `edge` on cards and buttons, 2px on chips, 4px on the hero screen.
- **Radii:** hero and sheets 28px, cards 20px, buttons and inputs 14px, tiles 10px, heat cells 8px, chips 999px.
- **Hard shadow = plate.** Never `box-shadow`. Wrapper `.plated` gets an `::after` filled with `plate`, same radius, `translate(var(--plate), var(--plate))`, `z-index: -1` (wrapper has `isolation: isolate`). Offsets: chips 2px, cards 4px, hero 6px.
- **Press:** the face translates `(plate, plate)` onto the plate. **Hover (desktop):** the face translates `(-2px, -2px)`. **Lifted row:** the face translates `(-4px, -4px)`. The plate itself never animates.
- **Sticker rule:** anything celebratory = 4px white die-cut outline + 3px ink outline + rotation from -6 to +6 degrees + 4px plate.
- **Spacing:** 4px grid. Page gutter 16 / 24 / 32px (mobile / md / lg). Card padding 16px mobile, 20px desktop. Card gap 12px mobile, 16px desktop. Section padding 32px mobile, 56px desktop. Content max-width 1200px. Breakpoints 640 / 768 / 1024 / 1280.
- **Focus:** 3px `arcade` outline, 2px offset. Tap targets at least 44px.

### 2.6 Textures (CSS only)

| Texture | CSS | Where |
|---|---|---|
| Halftone | `radial-gradient(circle, color-mix(in srgb, var(--color-edge) 10%, transparent) 1.2px, transparent 1.4px) 0 0 / 8px 8px` | `band` sections, behind section headers only |
| Sunburst | `repeating-conic-gradient(from 0deg, rgba(255,255,255,.07) 0 10deg, transparent 10deg 20deg)` | Hero sky, VS panel, fighter card |
| Stripes | `repeating-linear-gradient(-45deg, rgba(23,19,42,.18) 0 8px, transparent 8px 16px)` over the fill | XP bar, streak meter, HP bar |
| Checker | `conic-gradient(#17132A 25%, #fff 0 50%, #17132A 0 75%, #fff 0) 0 0 / 12px 12px` | Race gates, finale |
| Perforation | `mask: radial-gradient(circle 5px at 0 50%, transparent 98%, #000) ...` on both short edges | FOR FUN stub, rules tickets, receipt |
| Paper grain | Inline SVG `feTurbulence` (baseFrequency 0.8, 2 octaves) as a 128px data-URI tile at 5% opacity on `body` | Canvas only; off in lite mode |

### 2.7 Quiet rules (enforced in review)

1. Numbers sit only on `card`, `frost`, `jackpot` or tile faces. Never directly on halftone, sunburst or sky.
2. No full-bleed saturated bands. Sections alternate `canvas` and `band`. Each section has exactly one accent colour, used on its title sticker and at most one card.
3. Tilt budget: at most 2 rotated elements per mobile viewport, 4 on desktop. Tilted items hold 3 words or fewer.
4. Ambient stickers exist only inside the hero screen and the VS panel: 4 on mobile, 8 on desktop.
5. Titan One limits from 2.4.
6. `jackpot` yellow means money. `grape` means for fun. `frost` means you. No other use.
7. A leaderboard row has one primary number and one secondary number.
8. Every non-pot metric group carries a `ForFunStub`.

### 2.8 Iconography

`lucide-react` at stroke 2.75, always inside an `IconCoin` (28 to 36px circle, 2px edge, colour fill) when used as an object. Bare icons at stroke 2.25 are allowed in buttons and tabs. Custom SVG is limited to: `Rupee`, `Paisa`, `Sled`, avatar shapes, `Flame`, `Crown`, `SnowSplat`, `BossBlob`, badge frames, `Sfx`, `SnowCap`, six ambient primitives. No emoji anywhere.

### 2.9 Seasonal acts (`<html data-act>`, set by the server from the IST date)

| | Act 1, October "Golden Hour" | Act 2, November "Blue Hour" | Act 3, December "Aurora Night" |
|---|---|---|---|
| Sky (top to horizon) | `#3B2F7A` 0%, `#8A4FA0` 38%, `#F2788F` 72%, `#FFC28A` 100% | `#141B4D` 0%, `#27348B` 40%, `#4F6FD0` 75%, `#A9C8FF` 100% | `#0B0A24` 0%, `#151B4F` 55%, `#23307A` 100% |
| Orb | Low sun `#FFE7A3`, 64px | Moon `#FFF6E0`, 48px | Moon `#FFF6E0`, 48px |
| Far / mid hills | `#6B4E9E` / `#9A6FC0` | `#2B3A8C` / `#4259B8` | `#1A2260` / `#2A3A8F` |
| Stars | none | 12 | 18 |
| Aurora | none | none | 3 radial-gradient blobs |
| Snow layers | 1 (far) | 2 | 2, near layer at 1.5x density |
| `SnowCap` level | 1 (leaderboard header) | 2 (also tab bar) | 3 (also icicles under the brand bar) |
| Paisa wears | Muffler | Muffler + monkey cap | Muffler + monkey cap + aurora cape |

Sprint mode (final 72 hours): countdown shows HH:MM:SS, marquee bulbs chase at double speed, Paisa is `panic`, Scorebug time cell has a `ko` fill.

---

## 3. Design tokens

Paste into `app/globals.css`. Do not add a `night:` variant; components use semantic tokens only.

```css
@import "tailwindcss";

@theme {
  /* ---- constant colours ---- */
  --color-ink: #17132A;
  --color-ink-2: #5B5670;
  --color-paper: #FFF6E0;
  --color-custard: #FFE8B8;
  --color-jackpot: #FFD23F;
  --color-jackpot-deep: #E0A800;
  --color-pow: #FF5DA2;
  --color-arcade: #2F66F0;
  --color-grape: #7A5CFF;
  --color-go: #2ED47A;
  --color-fire: #FF8A1F;
  --color-ko: #FF4B3E;
  --color-frost: #CDEBFF;
  --color-ice: #6CC4FF;
  --color-snow: #FFFFFF;
  --color-snow-shade: #DCEBFA;
  --color-pine: #0F7F6A;

  /* ---- heat ramp ---- */
  --color-heat-1: #E3F2FF;
  --color-heat-2: #A9D8FF;
  --color-heat-3: #2ED47A;
  --color-heat-4: #FFA64D;
  --color-heat-5: #FF6B3D;

  /* ---- player identity ---- */
  --color-p1: #FF5A4F;  --color-p2: #FF9A3D;  --color-p3: #B8E040;
  --color-p4: #1FBF8F;  --color-p5: #35C9E8;  --color-p6: #3F6BFF;
  --color-p7: #8B6CFF;  --color-p8: #D65CF0;  --color-p9: #FF7AB8;
  --color-p10: #B07A52; --color-p11: #8C97B5; --color-p12: #A2467E;

  /* ---- radii ---- */
  --radius-cell: 8px;
  --radius-tile: 10px;
  --radius-btn: 14px;
  --radius-card: 20px;
  --radius-hero: 28px;
  --radius-pill: 999px;

  /* ---- type scale (mobile values; desktop steps below) ---- */
  --text-label: 0.75rem;      --text-label--line-height: 0.875rem;
  --text-label--letter-spacing: 0.06em; --text-label--font-weight: 800;
  --text-caption: 0.8125rem;  --text-caption--line-height: 1.125rem;
  --text-body: 0.9375rem;     --text-body--line-height: 1.375rem;
  --text-body-lg: 1rem;       --text-body-lg--line-height: 1.5rem;
  --text-name: 1rem;          --text-name--line-height: 1.25rem; --text-name--font-weight: 900;
  --text-title-sm: 1rem;      --text-title-sm--line-height: 1rem;
  --text-title-sm-d: 1.125rem; --text-title-sm-d--line-height: 1.125rem;
  --text-title: 1.5rem;       --text-title--line-height: 1.5rem;
  --text-title-d: 2rem;       --text-title-d--line-height: 2rem;
  --text-title-xl: 2rem;      --text-title-xl--line-height: 1.875rem;
  --text-title-xl-d: 3.5rem;  --text-title-xl-d--line-height: 3.25rem;
  --text-num-sm: 0.9375rem;   --text-num-sm--line-height: 1.125rem;
  --text-num-md: 1.375rem;    --text-num-md--line-height: 1.5rem;
  --text-num-lg: 1.625rem;    --text-num-lg--line-height: 1.75rem;
  --text-num-xl: 2.75rem;     --text-num-xl--line-height: 2.75rem;
  --text-num-hero: 3.5rem;    --text-num-hero--line-height: 3.25rem;
  --text-num-xl-d: 4rem;      --text-num-xl-d--line-height: 3.75rem;
  --text-num-hero-d: 6rem;    --text-num-hero-d--line-height: 5.5rem;

  /* ---- easing ---- */
  --ease-back: cubic-bezier(0.34, 1.56, 0.64, 1);
  --ease-expo: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-flap: cubic-bezier(0.5, 0.1, 0.8, 0.4);
  --ease-quick: cubic-bezier(0.2, 0.8, 0.2, 1);

  /* ---- keyframed loops ---- */
  --animate-bob: bob 2.4s ease-in-out infinite alternate;
  --animate-wobble: wobble 1.2s linear infinite;
  --animate-walk-a: walk-a 0.4s linear infinite alternate;
  --animate-walk-b: walk-b 0.4s linear infinite alternate;
  --animate-blink: blink 4s linear infinite;
  --animate-bulbs: bulbs 0.9s steps(2, jump-none) infinite;
  --animate-snow-far: snow-far 10s linear infinite;
  --animate-snow-near: snow-near 9s linear infinite;
  --animate-twinkle: twinkle 2.4s steps(2, jump-none) infinite alternate;
  --animate-aurora: aurora 28s ease-in-out infinite alternate;
  --animate-sunburst: spin 60s linear infinite;
  --animate-holo: spin 8s linear infinite;
  --animate-flutter: flutter 1.2s linear infinite;

  @keyframes bob { to { transform: translateY(-3px); } }
  @keyframes wobble { 0%, 49.9% { rotate: -3deg; } 50%, 100% { rotate: 3deg; } }
  @keyframes walk-a { from { rotate: -18deg; } to { rotate: 18deg; } }
  @keyframes walk-b { from { rotate: 18deg; } to { rotate: -18deg; } }
  @keyframes blink { 0%, 96%, 100% { scale: 1 1; } 98% { scale: 1 0.1; } }
  @keyframes bulbs { to { background-position: 24px 0; } }
  @keyframes snow-far { to { transform: translate(-72px, 192px); } }
  @keyframes snow-near { to { transform: translate(-120px, 300px); } }
  @keyframes twinkle { from { opacity: 0.4; } to { opacity: 1; } }
  @keyframes aurora { from { transform: translateX(-4%) rotate(-2deg); } to { transform: translateX(4%) rotate(2deg); } }
  @keyframes spin { to { rotate: 360deg; } }
  @keyframes flutter { 0%, 49.9% { rotate: -8deg; } 50%, 100% { rotate: 8deg; } }
  @keyframes intro-failsafe { to { opacity: 1; } }
}

@theme inline {
  --color-canvas: var(--wa-canvas);
  --color-band: var(--wa-band);
  --color-card: var(--wa-card);
  --color-well: var(--wa-well);
  --color-text: var(--wa-text);
  --color-text-2: var(--wa-text-2);
  --color-edge: var(--wa-edge);
  --color-plate: var(--wa-plate);
  --color-line: var(--wa-line);
  --color-chart-under: var(--wa-chart-under);
  --font-display: var(--font-titan), "Arial Rounded MT Bold", system-ui, sans-serif;
  --font-sans: var(--font-nunito), system-ui, sans-serif;
  --font-num: var(--font-barlow), "Arial Narrow", system-ui, sans-serif;
}

:root {
  color-scheme: light;
  --wa-canvas: #FFF6E0; --wa-band: #FFE8B8; --wa-card: #FFFFFF; --wa-well: #FFF1D2;
  --wa-text: #17132A; --wa-text-2: #5B5670;
  --wa-edge: #17132A; --wa-plate: #17132A; --wa-line: #E9DBB6; --wa-chart-under: #17132A;

  --edge-chip: 2px; --edge-card: 3px; --edge-hero: 4px;
  --plate-chip: 2px; --plate-card: 4px; --plate-hero: 6px;
  --gutter: 16px; --card-pad: 16px; --card-gap: 12px; --section-pad: 32px;
  --z-row-lift: 10; --z-scorebug: 30; --z-docked: 35; --z-tabbar: 40;
  --z-sheet: 50; --z-toast: 60; --z-confetti: 70;

  /* act 1 defaults */
  --act-sky: linear-gradient(180deg, #3B2F7A 0%, #8A4FA0 38%, #F2788F 72%, #FFC28A 100%);
  --act-orb: #FFE7A3; --act-hill-far: #6B4E9E; --act-hill-mid: #9A6FC0;
}
:root[data-theme="night"] {
  color-scheme: dark;
  --wa-canvas: #1D173F; --wa-band: #251E50; --wa-card: #302868; --wa-well: #1D173F;
  --wa-text: #FFF6E0; --wa-text-2: #BDB6DC;
  --wa-edge: #0A0716; --wa-plate: #0A0716; --wa-line: #453B85; --wa-chart-under: #FFF6E0;
}
:root[data-act="2"] {
  --act-sky: linear-gradient(180deg, #141B4D 0%, #27348B 40%, #4F6FD0 75%, #A9C8FF 100%);
  --act-orb: #FFF6E0; --act-hill-far: #2B3A8C; --act-hill-mid: #4259B8;
}
:root[data-act="3"] {
  --act-sky: linear-gradient(180deg, #0B0A24 0%, #151B4F 55%, #23307A 100%);
  --act-orb: #FFF6E0; --act-hill-far: #1A2260; --act-hill-mid: #2A3A8F;
}
@media (min-width: 768px)  { :root { --gutter: 24px; } }
@media (min-width: 1024px) { :root { --gutter: 32px; --card-pad: 20px; --card-gap: 16px; --section-pad: 56px; } }

/* player variable: set data-player="1..12" on any identity element */
[data-player] {
  --p-ink: #17132A;
  --p-tint: color-mix(in oklch, var(--p) 22%, var(--wa-card));
  --p-deep: color-mix(in oklch, var(--p) 70%, #17132A);
}
[data-player="1"] { --p: var(--color-p1); }   [data-player="2"] { --p: var(--color-p2); }
[data-player="3"] { --p: var(--color-p3); }   [data-player="4"] { --p: var(--color-p4); }
[data-player="5"] { --p: var(--color-p5); }   [data-player="6"] { --p: var(--color-p6); --p-ink: #FFF6E0; }
[data-player="7"] { --p: var(--color-p7); --p-ink: #FFF6E0; }
[data-player="8"] { --p: var(--color-p8); }   [data-player="9"] { --p: var(--color-p9); }
[data-player="10"] { --p: var(--color-p10); } [data-player="11"] { --p: var(--color-p11); }
[data-player="12"] { --p: var(--color-p12); --p-ink: #FFF6E0; }

/* plate */
.plated { position: relative; isolation: isolate; border-radius: var(--radius-card); --plate: var(--plate-card); }
.plated::after { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit;
  background: var(--color-plate); transform: translate(var(--plate), var(--plate)); }
.plated > .face { border: var(--edge-card) solid var(--color-edge); border-radius: inherit; background: var(--color-card); }

/* intro and motion guards */
[data-intro="play"] .intro { opacity: 0; animation: intro-failsafe 0s 2.5s forwards; }
[data-paused="true"], [data-paused="true"] * { animation-play-state: paused !important; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; }
  [data-intro="play"] .intro { opacity: 1; }
}
:root[data-calm="true"] *, :root[data-calm="true"] *::before, :root[data-calm="true"] *::after { animation: none !important; }
```

---

## 4. SVG graphics recipes

All strokes use `stroke-linecap="round" stroke-linejoin="round"`. Every animated SVG group sets `transform-box: fill-box; transform-origin: center` unless a pivot is given. "Ink" inside illustrations is the constant `#17132A` in both themes (stickers are lit objects).

### 4.1 `Rupee` (viewBox `0 0 24 32`)
One path, `fill="none"`, stroke `currentColor`, width 3.5: `M4 4H20 M4 11H20 M4 4H9C16 4 16 18 9 18H4 M4 18L15 30`.

### 4.2 `Paisa`, the jackpot with legs (viewBox `0 0 120 150`)

Layers, back to front:

| Group | Shapes |
|---|---|
| `cape` (Act 3 only) | Path `M30 50C4 70 0 110 14 132L40 120C30 100 34 76 46 60Z`, fill `linearGradient` (vertical: `#2ED47A`, `#6CC4FF`, `#7A5CFF`), ink stroke 4. Loop `flutter` reinterpreted as skewX: use `animate-flutter` on the group with pivot (38,54) |
| `shadow` | Ellipse cx60 cy142 rx30 ry5, ink at 18% |
| `legL` / `legR` | Line hip (48,104) to (44,130) and hip (72,104) to (76,130), ink stroke 8. Shoe: ellipse cx40 / cx80, cy134, rx11 ry6, fill `pow`, ink stroke 3. Sole stripe: white line 2px from x-9 to x+9 at y136. Pivot = hip |
| `armL` / `armR` | Line (20,70) to (8,84) and (100,70) to (112,84), ink stroke 6. Glove: white circle r6, ink stroke 3. Pivot = shoulder |
| `body` | Circle cx60 cy62 r44, fill `#FFD23F`, ink stroke 5. Milled rim: circle r36, no fill, stroke `#E0A800` 3, dasharray `2 5`. Edge shade: path `M92 82A44 44 0 0 1 44 103A50 50 0 0 0 92 82Z`, fill `#E0A800` at 50%. Highlight: path `M30 40A36 36 0 0 1 52 28`, white stroke 5, opacity 0.9 |
| `muffler` (all acts) | Band `M22 88Q60 108 98 88L96 100Q60 120 24 100Z`, fill `pow`, ink stroke 4, three white 3px stripes across. Tail: rounded rect 12x26 at (82,98), rotated 12deg, fill `pow`, ink stroke 3, three 4px fringe lines. Tail loops `animate-flutter`, pivot top-centre |
| `cap` (Acts 2, 3) | Dome: path following a circle r46 about (60,62) from (15,54) over the top to (105,54), closed by brow curve `Q60 40 15 54`; fill `arcade`, ink stroke 4. Brim band: the brow curve as a 6px `ice` stroke. Ear flaps: rounded rects 12x22 (rx 6) at (10,52) and (98,52), fill `arcade`, ink stroke 4. Pom-pom: white circle r8 at (60,12), ink stroke 3 |
| `face` | Swappable group, eyes at (46,58) and (74,58), mouth near (60,76). See moods |
| `prop` | Optional. Jackpot flag: pole line (112,84) to (112,40), ink 4; flag path 26x16 with one wave, fill `pow`, ink stroke 3, white `Rupee` at 10px |
| `back` (coin flip only) | Same body circle with `Rupee` at 44px height, ink |

Moods (each is 8 paths or fewer):

| Mood | Eyes | Mouth and extras |
|---|---|---|
| `smug` | Ink circles r5, pupils shifted +1.5px in x; a `#FFD23F` rect covers the top 45% of each with a 3px ink lower edge (half lids) | `M50 76Q62 84 72 72`, ink 4 |
| `hype` | 5-point ink stars, radii 6 and 2.6 | Closed path `M46 72Q60 92 74 72Z`, ink fill; tongue ellipse `pow` at (60,82), rx7 ry4 |
| `panic` | White circles r8, ink stroke 3, ink pupils r2.5 | `M46 78q4-5 7 0t7 0t7 0t7 0`, ink 3.5. Sweat drop at (94,36): teardrop 8x12, fill `ice`, ink 2.5 |
| `wink` | Left: ink circle r5. Right: `M68 58q6-6 12 0`, ink 4 | `M48 72Q60 86 72 72`, ink 4; tongue ellipse `pow` |
| `sleepy` | `M40 58q6 5 12 0` and `M68 58q6 5 12 0`, ink 4 | Ink ellipse rx4 ry3 at (60,78). Three "Z" in Titan One, 14 / 11 / 8px at (96,30), (106,20), (113,12) |
| `ko` | Two X marks, 9px lines, ink 4 | `M50 78H70`, ink 4. Three 4-point stars (6px) on an ellipse rx30 ry8 centred (60,14) |

Loops: body group `animate-bob`; eyes `animate-blink`; when `walking`, `legL` and `armR` use `animate-walk-a`, `legR` and `armL` use `animate-walk-b` (arms at 2/3 amplitude via a wrapper scale of the rotation: use +/-12deg variants). Coin flip: `rotateY 0 to 180` in 400ms `--ease-back`, swapping `face` for `back` at 90 degrees.

### 4.3 `StickerAvatar` shapes (viewBox `0 0 64 64`, centre (32,32))

One generator `shapePath(kind)` returns a closed path. Polar shapes sample `r(theta)` at 72 points and join with straight segments.

| Shape | Definition |
|---|---|
| Circle | r = 28 |
| Squircle | Superellipse `|x/27|^4 + |y/27|^4 = 1` |
| Starburst | 16 vertices alternating r = 29 and 22 |
| Hexagon | Regular, r = 29, pointy top |
| Diamond | Square rotated 45deg, r = 30 |
| Shield | `M32 4L56 12V30C56 46 46 55 32 60C18 55 8 46 8 30V12Z` |
| Blob | r = 26 + 3 sin(3 theta + 0.6) + 2 cos(2 theta) |
| Flower | r = 22 + 7 abs(cos(3 theta)) |
| Cloud | r = 24 + 4 abs(sin(2.5 theta)) |
| Ticket | Rounded rect 54x40, radius 6, with r5 semicircular notches at the middle of both short edges |
| Cog | 32 vertices, radius pattern 29, 29, 23, 23 repeating |
| Pentagon | Regular, r = 30, point up |

Render the path three times: white stroke 12; ink stroke 6; fill `var(--p)` with no stroke. Visible result is fill, 3px ink, 3px white. Below 28px rendered size, drop the white layer and the initials, and use `vector-effect: non-scaling-stroke` with a 2px ink stroke. Initials: Titan One 22px, fill `var(--p-ink)`, centred at (32,40).

Overlays (HTML, positioned on the avatar box): `Crown` top-centre (-30% y); `SyncDot` bottom-right; `SnowSplat` centred; "ZZZ" chip top-right when ghosting.

### 4.4 `Sled` (viewBox `0 0 64 40`)
- Runner: `M6 34H50Q60 34 60 24`, ink stroke 4, no fill.
- Struts: lines (16,34)-(16,26) and (42,34)-(42,26), ink 3.
- Deck: rounded rect x8 y20 w42 h8 rx4, fill `var(--p)`, ink stroke 3.
- Rider: a 26px `StickerAvatar` as an HTML child centred at (28,8).
- Speed lines (when `todayGain > 0`): three ink lines 2.5px, lengths 10 / 14 / 8, ending at x = 4, at y = 14 / 20 / 26.
- Snow spray (while moving): white circles r3, r4, r2.5 with 2px ink stroke at (4,34), (0,30), (-4,35); each scales 0 to 1 and fades over 300ms, 80ms apart.

Rendered at 64x40 on desktop, 48x30 on mobile.

### 4.5 `WinterScreen` hero scene (HTML container, radius 28px, 4px edge, 6px plate, `overflow: hidden`)

| # | Layer | Build |
|---|---|---|
| 0 | Sky | `div`, `background: var(--act-sky)` |
| 1 | Sunburst | `div` 160% wide square centred behind the pot, sunburst texture, `animate-sunburst` (Act 1 only; static otherwise) |
| 2 | Orb | Circle `var(--act-orb)`, 3px ink border. Act 1: right 14%, bottom 30%. Acts 2-3: right 16%, top 14% |
| 3 | Stars (Acts 2-3) | One SVG; N four-point stars 8 to 14px, fill `#FFF6E0`, positions from a seeded PRNG (seed 92). A quarter of them sit in one `<g>` with `animate-twinkle` |
| 4 | Aurora (Act 3) | Wrapper `div` with `animate-aurora` holding three static blobs: `radial-gradient(60% 50% at 50% 50%, rgba(46,212,122,.50), transparent 70%)` sized 140% x 60% at top -10%, left -20%; `rgba(108,196,255,.45)` 120% x 50% at top 5%, left 10%; `rgba(122,92,255,.40)` 100% x 55% at top -5%, left 30%. No blur |
| 5 | Far hills | SVG viewBox `0 0 400 120`, `preserveAspectRatio="none"`, bottom-anchored at 38% of the height: `M0 120V70L40 40L80 66L130 22L180 64L230 36L290 72L340 30L400 62V120Z`, fill `var(--act-hill-far)`, ink stroke 3. Snow caps (white, ink stroke 2.5) on the peaks at x = 40, 130, 230, 340, each `M(x-14) (y+12)L x y L(x+16) (y+14)L(x+8) (y+11)L(x+1) (y+17)L(x-6) (y+11)Z` |
| 6 | Mid hills | Same technique, bottom-anchored at 30%: `M0 120V84L60 52L110 78L170 44L240 80L300 56L360 82L400 66V120Z`, fill `var(--act-hill-mid)`, ink stroke 3 |
| 7 | Snow ground | `M0 120V86Q60 62 120 84T240 80T400 78V120Z`, fill white, ink stroke 3; a second copy shifted 8px down filled `#DCEBFA` behind it |
| 8 | Pines | Five pines at x = 6%, 14%, 58%, 86%, 94%. Each: trunk rect 6x10 `#B07A52`; three stacked triangles (widths 28 / 22 / 16, heights 16 each, overlapping 6px), fill `#0F7F6A`, ink stroke 2.5; a white blob (ellipse 10x4) on the top two tiers |
| 9 | Snowfall | Two pseudo-elements. Far: `inset: -192px -72px 0 0`, `background: radial-gradient(#fff 0 1.5px, transparent 2px) 0 0 / 72px 96px`, `animate-snow-far`. Near (Acts 2-3): `inset: -300px -120px 0 0`, `radial-gradient(#fff 0 2.5px, transparent 3px) 0 0 / 120px 150px`, `animate-snow-near`; Act 3 tile is 80px x 100px |
| 10 | Marquee bulbs | A 10px strip inside the top edge: `radial-gradient(circle 4px, #FFD23F 98%, transparent) 0 0 / 24px 10px` over `radial-gradient(circle 4px, #fff 98%, transparent) 12px 0 / 24px 10px`, with `animate-bulbs` |
| 11 | Content | Chips, flip tiles, Paisa, bubble (HTML; see 6.2) |
| 12 | Season ticks | 4px bar on the bottom inner edge: 92 equal ticks, days elapsed filled `#FFD23F`, the rest white at 30% |

### 4.6 `SnowCap` (viewBox `0 0 320 24`, `preserveAspectRatio="none"`)
Fill path `M0 14Q10 2 28 8T64 6T104 10T150 5T200 9T250 4T296 8Q312 4 320 14V24H0Z`, white. Then stroke only the top curve (same path up to the `Q312 4 320 14`) in `edge`, 3px. Positioned `top: -12px`, full width of its card. Level 2 adds two rounded drips (ellipses 18x12 and 12x10) overlapping the card by 8px at 22% and 71%. Level 3 adds five icicles under the brand bar: triangles 8x14, fill `frost`, 2px edge stroke.

### 4.7 `Sfx` starburst (viewBox `0 0 200 140`)
`burst(n, rOuter, rInner)` produces 2n vertices about (100,70), then y is scaled by 0.7. Defaults n = 14, 96, 74. Draw: white stroke 10 copy, then fill (by tone) with ink stroke 4. Text: Titan One, centred, three stacked `<text>`: white stroke 12, ink stroke 7, fill. Sizes: 44px up to 5 characters, 34px up to 9, 26px beyond. Whole sticker rotated -6deg.

Tones: `pow` (K.O., OVERTAKE), `go` (LEAPFROG, NEW BEST), `fire` (COMBO xN), `jackpot` (CHA-CHING, NEW LEADER), `grape` (CROWN STOLEN, BOSS K.O.), `ice` (CHAI SAVE).

### 4.8 `Flame` (viewBox `0 0 24 32`)
Outer: `M12 1C14 8 22 12 22 21A10 10 0 0 1 2 21C2 15 6 13 7 8C9 11 10 12 11 12C11 8 11 4 12 1Z`, ink stroke 2.5. Inner: the same path scaled 0.55 about (12,24).

| Tier | Streak | Outer / inner | Extra |
|---|---|---|---|
| Warm | 3 | `#FF8A1F` / `#FFF1B8` | none |
| On Fire | 7 | `#FF8A1F` / `#FFF1B8` | two 2px ink spark dots; scale 1.1 |
| Blazing | 14 | `#6CC4FF` / white | scale 1.15 |
| Inferno | 30 | `#7A5CFF` / `#FF5DA2` | scale 1.2 |
| Supernova | 60 | `#FFF6E0` with holo overlay | scale 1.25 |
| Perfect Arc | 92 | holo | three 4px stars above |

Below 3 the flame is an outline only (no fill).

### 4.9 `Crown` (viewBox `0 0 28 20`) and `SnowSplat` (viewBox `0 0 48 48`)
- Crown: `M2 18L4 6L10 12L14 3L18 12L24 6L26 18Z`, fill `grape`, ink stroke 2.5; three `#FFF6E0` dots r1.5 on the points. (Grape, not gold: it is a fun-layer award.)
- Rank-1 coin marker (money): a 20px `jackpot` circle, 2px ink stroke, with a 10px `Rupee`.
- SnowSplat: polar blob r = 16 + 5 abs(sin(3.5 theta)) about (24,24), white, ink stroke 2.5, plus three satellite circles r3 at radius 23 (angles 20, 140, 250 degrees).

### 4.10 `BadgeSticker` (viewBox `0 0 96 96`, centre (48,48))

| Rarity | Frame | Face fill | Glyph colour |
|---|---|---|---|
| Common | Circle r40; inner ring r32, ink stroke 2, dasharray `1 5` | `#CDEBFF` | ink |
| Rare | Scalloped cap: r = 40 + 3 cos(16 theta) | `#2ED47A` | ink |
| Epic | Shield `M48 6L84 18V46C84 68 68 82 48 90C28 82 12 68 12 46V18Z` plus two ribbon tails (`M20 70L10 92L24 86L30 94L36 74Z` and its mirror), tails `#FF5DA2` | `#7A5CFF` | paper |
| Legendary | 16-point burst, radii 44 and 37; inner circle r30 with 2px ink stroke | `#FFF6E0` plus holo | ink |
| Cursed | Circle r40; inner ring r34 in `#FF4B3E`, 4px; one crack polyline from (30,20) to (44,40) to (38,52) | `#17132A` | paper |

All frames: white stroke 8 beneath, ink stroke 3. Glyph: a 36px lucide icon centred, stroke 2.75. Holo: an HTML `div` clipped to the frame polygon holding a child `conic-gradient(#FF5DA2, #FFD23F, #2ED47A, #6CC4FF, #7A5CFF, #FF5DA2)` at 35% opacity with `animate-holo` (the child rotates; nothing repaints). Locked: frame filled `line`, dashed 2px `edge` outline (`4 4`), "?" in Titan One 28px, and a progress ring (circle r45, `arcade` stroke 4, `pathLength="100"`, `stroke-dasharray="{pct} 100"`, rotated -90deg).

### 4.11 `BossBlob` rig (viewBox `0 0 160 160`)

| Part | Build |
|---|---|
| Silhouette `blob` | `M24 110C16 60 44 24 80 24C116 24 144 60 136 110C132 136 108 144 80 144C52 144 28 136 24 110Z` |
| Silhouette `spiky` | 12-point star about (80,84), radii 62 and 50 |
| Silhouette `tall` | Rounded rect x44 y16 w72 h128 rx36 |
| Body | Silhouette filled `boss.color`, ink stroke 5 |
| Eyes | White circles r11 at (60,64) and (100,64), ink stroke 3; ink pupils r4.5 |
| Brows | Lines (48,46)-(70,54) and (112,46)-(90,54), ink 5 |
| Mouth | `M58 84Q80 96 102 84`, ink 4. Optional fangs: two white triangles 8x10 under the mouth, ink stroke 2.5 |
| Horns (optional) | Triangles `M50 30L44 8L62 24Z` and its mirror, fill `#FFF6E0`, ink stroke 3 |
| Belly bubble | White circle r22 at (80,112), ink stroke 3, holding a 26px lucide icon in ink |

States: `idle` (`animate-bob`); `hit` (a white copy of the silhouette, opacity 0 to 0.9 to 0 in 120ms, plus shake); `smug` (half-lid rects over the eyes); `enraged` (brows `#FF4B3E`, two white steam circles at (20,50) and (140,50) scaling 0.6 to 1.2 and fading, 900ms loop); `ko` (eyes become X marks, group rotates 90deg and scales 0.8, three stars orbit).

### 4.12 Ambient primitives (24px each, ink stroke 2.5, white die-cut)
Star (4-point, `#FFF6E0`), plus (`pow`), donut (`ice` ring), squiggle (`go`, path `M2 12q4-8 8 0t8 0`), zigzag (`fire`), snowflake (three 18px white lines crossed at 60deg with 3px end ticks). Positions seeded; each uses `animate-wobble` with a random negative delay.

### 4.13 Charts (hand-rolled SVG, no chart library)

| Chart | Recipe |
|---|---|
| `StepBars` | Bars 10px wide (6px at "All"), radius 3, 2px `edge` stroke, fill from the heat ramp; a `grape` 4px cap on days won. Dashed 2px `edge` line at 10,000. 7-day mean as a double-drawn line (5px `chart-under`, 3px `arcade`). X ticks every 7 days, `num-sm` |
| `WeekBars` | 14 bars (W0 to W13), 3px `edge` stroke, fill `var(--p)`; a medal chip above the bar when a Week Cup medal was won |
| `RaceTrace` | x = day, y = cumulative steps minus the field mean ("vs field") or minus the viewer ("vs me"). Double-drawn lines per player; selected line full opacity, others 35%; end labels with initials; zero line dashed |
| `Sparkline` | 7 points, 3px `var(--p)` line over 5px under-stroke, last point as a 5px dot |
| `Ring` | Two circles r = 42 in a 100 box, stroke 10, `pathLength="100"`; track `line`, value `go` (or `ice` when below goal), `stroke-dasharray="{pct} 100"`, rotated -90deg |
| `Heatmap92` | CSS grid of `div`s, not SVG (see 7.52) |

### 4.14 Share images (`next/og`, flexbox only, no emoji, fonts bundled as TTF: Titan One, Nunito 800, Barlow Condensed 800)

| Route | Size | Layout |
|---|---|---|
| `/api/og/front?d=YYYYMMDD` | 1200x630 | Paper background; 18 SVG sunburst wedges in `custard`; 12px ink frame. Top-left wordmark sticker. Headline Titan One 60: "DAY 23 - ROHAN LEADS BY 3,412". Pot in Barlow 800 at 132px with the SVG rupee. Chip "69 DAYS LEFT". Right: top-3 avatars on three ink-outlined blocks (heights 120 / 170 / 90). Paisa bottom-right at 180px |
| `/api/og/ko?a=&b=&d=` | 1080x1920 | `pow` sunburst; two avatars at 320px; Sfx "K.O." or "LEAPFROG"; gap in Barlow 800 at 200px; revenge line; site URL chip |
| `/api/og/badge?p=&b=` | 1080x1920 | Badge sticker at 520px, name in Titan One 72, criteria, holder avatar |
| `/api/og/week?w=` | 1080x1920 | Boss, result, Week Cup podium, biggest mover |

Share buttons append `?d=YYYYMMDD&v=HH` so WhatsApp refetches the preview. `generateMetadata` on `/` points `og:image` at `/api/og/front` with the same `d`.

---

## 5. Motion catalogue

### 5.1 Tokens (`lib/motion.ts`)

```ts
export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 30, mass: 0.8 }, // taps, toggles, chips, sheets
  bouncy: { type: 'spring', stiffness: 380, damping: 18, mass: 1 },   // stickers, SFX, badges, Paisa
  chunky: { type: 'spring', stiffness: 260, damping: 24, mass: 1.1 }, // cards, leaderboard reorder
  glide:  { type: 'spring', stiffness: 120, damping: 20, mass: 1 },   // sleds, bars, HP, rings
} as const;
export const ease = {
  back: [0.34, 1.56, 0.64, 1], expo: [0.16, 1, 0.3, 1],
  flap: [0.5, 0.1, 0.8, 0.4],  quick: [0.2, 0.8, 0.2, 1],
} as const;
export const dur = { tap: 0.12, micro: 0.16, small: 0.24, medium: 0.4, large: 0.7 };
export const stagger = { list: 0.045, hero: 0.07, cap: 8 }; // items after the 8th arrive with the 8th
```

Setup: `<LazyMotion features={domMax} strict>` with `m.*` components; `<MotionConfig reducedMotion="user" transition={spring.snappy}>`.

### 5.2 Calm levels (`useCalm()` returns `'full' | 'lite' | 'calm'`)

| Level | Trigger | Effect |
|---|---|---|
| `calm` | `prefers-reduced-motion: reduce`, or Chill Mode on (sets `data-calm="true"`) | Reduced-motion column below applies; all keyframe loops off; confetti off; no cutscene sheet (toasts instead) |
| `lite` | `hardwareConcurrency <= 4`, or `deviceMemory <= 2`, or `connection.saveData` | Ambient only: sunburst static, ambient stickers 4 to 2, near snow layer off, grain off, confetti particles halved. Core moments unchanged |
| `full` | Otherwise | Everything |

### 5.3 Intro without hydration flash

- Cookie `wa_intro_day` (IST date). Absent or stale: the server renders the hero and `<html data-intro="play">`. Present: no hero, no intro.
- Elements with class `intro` start at `opacity: 0` through CSS. The client sequence reveals them; a CSS failsafe reveals them at 2.5s; reduced motion shows them at once.
- After the sequence (or a skip tap) the client sets the cookie, expiring at the next IST midnight, and removes `data-intro`.

### 5.4 Hype budget

- At most **one** interrupting moment (a `Sheet`) per viewer per IST day (`localStorage wa:hypeDay`).
- It opens 600ms after the page (or intro) has settled, never before content is visible. It auto-dismisses after 6s; a tap anywhere or the Skip button closes it.
- Priority: rank change involving the viewer at the last settle, then badge unlock, then streak tier-up, then Day Crown won. Everything else becomes a `Toast` (max 3 stacked, 4s each).
- Shake exists only inside the sheet panel. `navigator.vibrate` only on user-initiated actions.
- Celebrations after a log submission are user-initiated and do not count against the budget.

### 5.5 Named animations

| Name | Trigger | What animates | Timing | Reduced motion / Chill |
|---|---|---|---|---|
| **Insert Coin** | First Home visit of the IST day | Screen fades in; far then mid hills rise `y 24 to 0`; pot label chip pops `scale .6 to 1`; pot tiles flip from the right, 3 flips each; countdown tiles flip once; Paisa drops from `y -120`, lands with `scaleY .9 to 1`; bubble pops from its bottom-right corner; `YourMoveCard` pops; leaderboard rows slam in reverse rank order (`y 16 to 0`, opacity) | Screen 200ms; hills at 100ms, 500ms `expo`, 70ms apart; chip at 250ms `bouncy`; pot at 350ms; countdown at 600ms; Paisa at 700ms `bouncy`; bubble at 1000ms `bouncy`; card at 900ms `chunky`; rows from 1000ms, 45ms stagger. Ends by 1600ms. Tap skips | Everything in place, one 200ms opacity fade |
| **Flipboard** | Pot or countdown digit changes; intro | Tile has 4 halves. `flap-top` (old digit, top half) rotateX 0 to -90, origin bottom. Then `flap-bottom` (new digit, bottom half) rotateX 90 to 0, origin top. Parent `perspective: 400px` | 90ms `flap` + 90ms `quick`; 30ms stagger from the right | Instant swap, 150ms crossfade |
| **Odometer** | A live number changes after mount, or enters view the first time | `@number-flow/react` digit roll with trend direction | `transformTiming` 900ms `expo` (1,400ms for `num-xl` totals) | NumberFlow's instant swap |
| **Leapfrog** | Standings order changes (after a log, a poll refresh, or inside the replay sheet) | Row wrappers: `layout="position"`, `chunky`, inside one `LayoutGroup`. Climbing row face (child): `scale 1 to 1.04 to 1`, `rotate 0 to -1.5 to 0deg`, translate to `(-4px,-4px)` and back, z-index 10; `MoveChip` pops `scale 0 to 1`. Falling row face: `scale 1 to .98 to 1`, a `ko` overlay `opacity 0 to .35 to 0` | Face keyframes 600ms; chip `bouncy`; overlay 500ms | Order swaps instantly; changed rows get a 400ms `frost` background fade; chips shown |
| **Rank Swap** | A `RankPlate` value changes | `scaleY 1 to 0` (swap text) `to 1` | 90ms + `snappy` | Instant |
| **While You Were Away** | Hype budget grants a rank-change recap | Sheet rises. Mini leaderboard (max 6 rows) applies up to 5 overtakes one at a time with Leapfrog; an `Sfx` pops between the rows. Final frame: sunburst spins up (`rotate`, 60s loop), two avatars slide in from the sides, winner slides 24px past, Sfx pops, panel shakes `x +/-4px` twice | 900ms between overtakes; avatars `chunky`; Sfx `bouncy`; shake 240ms | No sheet. One toast: "Priya passed you. Gap 3,412." |
| **Squish** | Press or hover on any plated control | Press: face translates `(plate, plate)`. Release: back with `snappy`. Hover (pointer: fine): face `(-2px,-2px)` | 120ms down | Press = opacity 0.85; no hover move |
| **Sticker Wobble** | Idle stickers (ambient, FOR FUN stub on hover, Sfx at rest) | `rotate +/-3deg` on twos | `animate-wobble`, 1.2s | Static |
| **Streak Meter** | Streak value shown or changed | Fill `scaleX` with `glide`; stripes are a 200%-wide child translated -16px per 600ms; on tier-up a white overlay flashes `opacity 0 to .8 to 0` and "COMBO xN" pops | Flash 240ms; pop `bouncy` | Static bar and number |
| **Sticker Slap** | Badge unlock (sheet or log receipt) | Badge `scale 2.4 to 1`, `rotate -20 to -6deg`; landing squash `scaleY .92 to 1`; dust ring (circle `scale .6 to 1.6`, opacity `.6 to 0`); shine (a 40%-wide white gradient bar, `translateX -120% to 220%`, clipped to the badge); Snow Pop confetti | `bouncy`; ring 400ms; shine 500ms at +200ms | Badge fades in over 200ms; static `Sfx` burst behind it; no confetti |
| **Boss Hit** | Boss HP is lower than at the viewer's last visit, when the card enters view | White flash overlay; shake `x +/-6px`, 4 steps; damage number floats `y 0 to -40` and fades; broken HP segments drop `y 0 to 24`, `rotate 0 to 20deg`, fade | Flash 120ms; shake 240ms `steps(4)`; float 700ms | HP bar updates; text "took 12,480 damage" |
| **Boss K.O.** | Boss defeated since last visit | Blob rotates 90deg, scales to 0.8, stars orbit; Snow Pop | `chunky` | Static K.O. pose |
| **Sled Dash** | Race page enters view; camera change; selection | Sled `x` with `glide`; gain trail `scaleX 0 to 1` from the ghost (origin left); snow spray | Lanes staggered 45ms, top to bottom | Sleds at final x |
| **Season Replay** | Play button | One `progress` motion value runs Day 1 to today; each sled's `x` is a `useTransform` over a precomputed array; camera domain interpolates per day; rank text swaps; an `Sfx` "OVERTAKE" pops between lanes per overtake (queue capped at 3 on screen) | 220ms per day at 1x, 110ms at 2x | A day-by-day scrubber with instant positions |
| **Jackpot Rain** | New overall leader at a settle (viewer's first visit after); finale | `canvas-confetti`, `useWorker: true`, shapes from `shapeFromPath` (coin circle, 4-point star), colours `#FFD23F`, `#E0A800`, `#FFFFFF`; origin `y: -0.1`, random x, `angle: 270`, `spread: 40`, `startVelocity: 20`, `gravity: 1.2`, `ticks: 160`; 80 particles mobile, 160 desktop, in 4 bursts | 1.6s | Off (`disableForReducedMotion`); a "NEW LEADER" `Sfx` appears |
| **Snow Pop** | Non-money celebrations (badge, crown, boss, streak tier) | `canvas-confetti` from the element centre: snowflake path and circles, colours `#FFFFFF`, `#CDEBFF`, `#7A5CFF`; `spread: 70`, `startVelocity: 28`; 40 mobile, 80 desktop | 1.2s | Off |
| **Scorebug Drop** | Hero sentinel leaves the viewport (IntersectionObserver) | Scorebug `y -100% to 0`, opacity | `snappy` | Opacity only |
| **Pop on View** | Cards entering the viewport, once | `opacity 0 to 1`, `y 12 to 0`, `scale .96 to 1`, `rotate -1.5 to 0deg`; viewport margin `-10%` | `chunky` | Opacity only |
| **Coin Drop** | Log submit | The button's coin (24px `jackpot` circle) translates `y 0 to 36` into a slot and scales to 0; then `Sfx` "CHA-CHING" pops; `navigator.vibrate(12)` | Coin 280ms `flap`; Sfx `bouncy` | Button shows a check; no Sfx motion |
| **Receipt Print** | After Coin Drop | Receipt card reveals top to bottom via `clip-path: inset(0 0 100% 0)` to `inset(0)`; lines fade in 60ms apart | 500ms `expo` | Opacity only |
| **Snowball Splat** | A snowball is thrown; the target next sees their row | Ball (16px white circle) flies along an arc from the thrower's row (keyframes on `x`, `y`); `SnowSplat` scales `0 to 1.2 to 1` on the avatar | Flight 450ms `quick`; splat `bouncy` | Splat fades in |
| **Sheet Rise** | Any `Sheet` opens | `y 100% to 0`; scrim opacity `0 to .5`; drag down past 80px or 500px/s closes | `snappy` | Opacity only |
| **Page Step** | Route change (`template.tsx`) | `opacity 0 to 1`, `y 8 to 0` | 220ms `expo` | Opacity only |
| **Heat Fill** | Heatmap enters view | Cells `opacity 0 to 1`, `scale .6 to 1`, date order | 6ms stagger, about 550ms total | All visible |
| **Chart Draw** | A chart enters view | Lines `pathLength 0 to 1`; bars `scaleY 0 to 1` from the baseline | 800ms `expo`, bars 12ms stagger | Drawn |
| **Tab Hop** | Tab becomes active | Icon coin `y 0 to -4 to 0` | 2 steps, 160ms | Colour change only |
| **Toast** | Low-priority event | `y 24 to 0`, opacity; exits `y 0 to 24` | `snappy`; exit 180ms | Opacity only |
| **Paisa Idle / Walk / Flip** | Always / on Race and in the Scorebug during replay / on pot changes | See 4.2 | CSS loops | Static pose |
| **Ambient set** | Hero in view | Snowfall, bulbs, twinkle, aurora, sunburst (4.5) | See keyframes | Static |

### 5.6 Ambient loop budget (mobile, at most 6 concurrent)

| Act | Loops |
|---|---|
| 1 | Far snow, sunburst, bulbs, Paisa bob, Paisa blink, muffler tail |
| 2 | Far snow, near snow, bulbs, Paisa bob, Paisa blink, star twinkle |
| 3 | Far snow, near snow, aurora wrapper, Paisa bob, Paisa blink, star twinkle (bulbs static) |

An IntersectionObserver sets `data-paused="true"` on the hero when it is off-screen; `visibilitychange` pauses everything. Ambient stickers count against the budget only on desktop (limit 12).

---

## 6. App shell and pages

### 6.1 Shell

- **Brand bar** (52px, not sticky on Home, sticky on other pages; `canvas` fill, 3px bottom edge). Left: wordmark sticker ("WINTER ARC" in Titan One 18 with a tilted `pow` "-ADE" tag). Home: right side shows a rules button (`IconCoin` with lucide `CircleHelp`) and the viewer's avatar (opens `SettingsSheet`). Other pages: centre shows the page title, right side the same two buttons.
- **Scorebug** (56px, sticky at top on Home). See 7.27.
- **Tab bar** (mobile, 64px, fixed bottom, `card` fill, 3px top edge, `SnowCap` from Act 2): Home (`House`), Race (`Flag`), a raised 60px `jackpot` coin button labelled LOG (`Footprints`), Feed (`Megaphone`), Badges (`Award`). Active tab: icon coin filled `arcade`, label in `text`.
- **Desktop (1024px and up):** the brand bar becomes a sticky 64px bar with nav pills in the centre (Home, Race, Feed, Badges, Rules) and a `jackpot` "INSERT COIN" button before the avatar. No tab bar. 12-column grid, max-width 1200px.
- **Identity:** viewing is open. `WhoAreYou` (avatar grid + 4-digit PIN from the organiser) sets a signed httpOnly cookie, so the server renders the personalised Home with no flash. The PIN is required to log, react, taunt or throw.
- **Polling:** Home and Race revalidate every 60s while the tab is visible (`router.refresh()`), which is what triggers Odometer and Leapfrog live.

### 6.2 Home `/`

**Mobile, top to bottom**

1. **Brand bar.**
2. **Hero `JackpotMarquee`** (first visit of the IST day only), height `clamp(300px, 44svh, 380px)`, 16px inner padding. Content stack, left-aligned:
   - Chip: "SEASON 1 - DAY 3 OF 92".
   - Chip (`jackpot` fill): "JACKPOT - WINNER TAKES ALL".
   - `FlipTiles` pot: rupee tile + 5 digit tiles (40x56, `num-hero`), static comma.
   - Caption chip: "12 players x ₹5,000".
   - `Countdown` tiles (28x36): "89 D 14 H 22 M", label "TO THE BUZZER".
   - Bottom-right: `Paisa` at 96px standing on the snow line. Bottom-left: `SpeechBubble` (max 190px wide, 2 lines).
   - On repeat visits this section is not rendered. Tapping the Scorebug's pot cell opens it in place.
3. **`Scorebug`** (in flow under the brand bar on repeat visits; drops in when the hero scrolls away on the first visit).
4. **`YourMoveCard`** (`frost` face). Hierarchy:
   - Tier 1: `RankPlate` large ("#4" + "of 12"); total steps as `num-xl` Odometer with label "TOTAL STEPS"; Paisa mini (56px, mood from 9.3) top-right.
   - Tier 2: `Ring` (72px, today vs 10,000, today's steps in the centre) beside **one coaching sentence** (Nunito 800, 17px) with the number in Barlow 800.
   - Tier 3: two `RivalChip`s side by side: Nemesis and Hunter.
   - Streak line under a `ForFunStub`: `Flame` + "Streak 6 - 2,140 to keep it" + Chai Flask count.
   - CTA: "INSERT COIN" (primary, full width). Text button: "How is this calculated?" expands the maths line.
   - Not identified: the card shows "Who are you?" and the avatar grid instead.
5. **Standings** (`Leaderboard`, section title sticker "HIGH SCORES", `SnowCap`).
   - Tabs: SEASON (sub-label "decides the pot") / TODAY / WEEK (both with `ForFunStub`).
   - SEASON only: secondary toggle chips GAP / NEXT / TODAY / 7D AVG (persisted in `localStorage`).
   - `StatusLine`.
   - Rows; `MoneyLine` directly under rank 1; `CloseBracket` where it applies; `DockedYouRow`.
6. **Yesterday** (`YesterdayStrip`, `band` background): five snap cards.
7. **This week** (`canvas`): `BossCard`, then `WeekCupCard`.
8. **The Noise** (`band`): latest 3 `FeedItem`s, link "ALL NOISE".
9. **Footer:** "Badges are for bragging. Steps are for the bank."; links to Rules and settings; "updated 12 min ago".

Sections 6 to 9 use `content-visibility: auto; contain-intrinsic-size: auto 480px`.

**Desktop**

1. Brand bar with nav.
2. Hero, full width, 420px tall, every visit (it does not push the table far on desktop): columns 1-7 hold the chips, pot tiles (`num-hero-d`, tiles 64x92) and countdown; columns 8-12 hold Paisa at 220px with the bubble and a `Podium` of the top 3.
3. Scorebug becomes sticky under the brand bar after the hero.
4. Two columns: columns 1-8 hold the Standings as a full table (columns: rank, move, player, TOTAL, GAP, NEXT, TODAY, 7D AVG, LAST 7 as seven mini heat cells); columns 9-12 hold a sticky rail with `YourMoveCard`, `BossCard`, `WeekCupCard`.
5. Yesterday as a 5-column grid (12 columns wide).
6. The Noise (columns 1-8) beside recent badges (columns 9-12).
7. Footer.

**`YourMoveCard` maths (all from `lib/coach.ts`)**

```
daysLeft      = 92 - dayIndex(today) + 1                      // includes today
avg7(p)       = mean of p's last 7 settled days (all settled days if fewer; 10,000 if none)
gapAhead      = nemesis.total - me.total
catchPace     = avg7(leader) + (leader.total - me.total) / daysLeft
todayTarget   = max(10,000, ceil(catchPace))
remaining     = max(0, todayTarget - me.today)
leaderTarget  = max(10,000, ceil(avg7(hunter) - (me.total - hunter.total) / daysLeft))   // when I lead
walkMinutes   = ceil(steps / 100)
catchDate     = avg7(me) > avg7(nemesis) ? today + ceil(gapAhead / (avg7(me) - avg7(nemesis))) : null
huntStatus    = d = gapNow - gapThreeSettledDaysAgo;  d < -500 CLOSING;  d > 500 SLIPPING;  else HOLDING
```

Sentence priority: (1) not identified; (2) I lead: defend sentence; (3) `gapAhead + 1 <= 3,000`: pass-now sentence; (4) `remaining > 0`: catch-up sentence; (5) target done. Copy in 9.2.

### 6.3 Race `/race`: "THE CIRCUIT"

**Mobile, top to bottom**

1. Brand bar (title "THE CIRCUIT", subtitle "Who is ahead, and by how much").
2. Summary chips: Leader (name, total) / Spread (first to last) / Closest battle (two initials, gap).
3. Controls row: `Segmented` PACK / FULL; REPLAY button; speed chip 1x / 2x (visible while playing).
4. **`Circuit`**. One lane per player in current rank order, lane height 44px.
   - Fixed left column (72px): rank and name. Fixed right column (72px): gap to the racer ahead (`num-sm`, in a chip; the leader shows "LEADER").
   - Track between them: lanes alternate `card` and `frost` at 40%, dashed centre line, `Ruler` on top (sticky), checkered `Gate`s at 1L, 2.5L, 5L, 7.5L, 10L, 12.5L and 15L when inside the domain.
   - Per lane: dotted ghost outline at yesterday's settled position; gain trail from ghost to sled (`var(--p)` at 50%, 6px tall); `Sled`.
   - Paisa (40px, walking, with the flag) sits 24px beyond the leader's sled; `smug`, or `panic` when the top-2 gap is under the chaser's `avg7`.
   - Camera: PACK domain = `[min - 5% of span, max + 12% of span]` with a zig-zag axis-break mark at the left edge; if span is 0 use `[max - 5,000, max + 1,000]`. FULL domain = `[0, max * 1.12]`.
   - There is no distance finish line. Under the track, the `DayStrip` shows that the race ends when the clock does; during replay it is the scrubber.
5. Tapping a lane opens `RacerSheet`.
6. **`RaceTrace`** with a "vs field / vs me" toggle. Horizontally scrollable, anchored at today.
7. **`PaceCalculator`.**

**Desktop:** summary chips and controls on one row. Circuit on columns 1-9 with 52px lanes and 64px sleds; a sticky rail on columns 10-12 shows the selected racer (replacing the sheet). Below: Race Trace (columns 1-8) beside Pace Calculator (columns 9-12).

### 6.4 Player `/p/[slug]`

**Mobile, top to bottom**

1. `FighterCard`.
2. Stat tiles, 2 columns x 4: Total steps; Daily average; Best day (with date); Days won (count and share); Distance km; Active minutes; Calories; Workouts.
3. FOR FUN block (one card under a `ForFunStub`): `XpBar` with level and title; `StreakMeter` (current, longest, flasks, perfect halo); Week Cup medals (gold / silver / bronze counts).
4. Rivals: on your own profile, Nemesis and Hunter `RivalChip`s at full width with catch date and nemesis ledger ("You out-stepped Priya on 9 of 14 days"). On someone else's: "Versus you" mirrored bars (total, average, best day) and a link to `/vs/[you]/[them]`.
5. `Heatmap92` with legend.
6. Charts: `StepBars` (range chips 14 / 30 / All), `WeekBars`.
7. `BadgeShelf`: earned, then "Up next" (three closest with progress).
8. `WorkoutLog`.

**Desktop:** FighterCard (columns 1-5) beside stat tiles (6-12, 4 x 2). Rivals (1-5) beside the FOR FUN block (6-12). Heatmap (1-8, 14 columns x 7 rows) beside BadgeShelf (9-12). Charts two-up. Workouts full width.

### 6.5 Badges `/badges`: "STICKER BOOK"

**Mobile:** (1) header: "You: 9 of 32", money reminder line; (2) "Up next for you": three locked badges with progress; (3) "Rarest flex": badges held by exactly one player; (4) filter chips: All / Mine / Common / Rare / Epic / Legendary / Cursed; (5) grid, 3 columns, grouped by rarity, each tile = sticker, name, up to four stacked mini-avatars. Tap opens `BadgeSheet`.
**Desktop:** header and "Up next" side by side; grid 6 columns; `BadgeSheet` is a centred modal (480px).

### 6.6 Feed `/feed`: "THE NOISE"

**Mobile:** (1) filter chips: All / Drama (overtakes, taunts, snowballs) / Flex (badges, crowns, bests, streaks) / Workouts / System (edits, flags, corrections, boss reports); (2) events grouped under sticky day headers ("DAY 3 - SAT 3 OCT"); (3) `TauntComposer` pinned above the tab bar.
Special wide cards: overtakes (`pow` face), the daily boss report (`grape` stub), the Monday "WEEK CLEAR" recap (opens `StoryDeck`), edit-log entries with proof thumbnails.
**Desktop:** feed in columns 1-7; rail in columns 8-12: "Hot right now" (closest battle, streaks at risk tonight, who has not synced), then the composer.

### 6.7 Log `/log`: "INSERT COIN"

**Mobile, top to bottom**

1. "Playing as {name}" with a switch link. Declared primary source chip (set once; editable by the organiser).
2. Day picker (`Segmented`): Today / Yesterday / 2 days ago. Locked days are disabled. During launch week a one-time "Backfill Days 1-3" banner lists the missing days.
3. Entry display: a `well` with the typed value in `num-xl`, grouped live. No flip tiles.
4. `ImpactLine`.
5. `Numpad`.
6. "More details" accordion: distance (km), active minutes, calories.
7. Proof: screenshot upload (required for manual entries), shows a thumbnail.
8. `CoinSlot` submit button.
9. "Add a workout": type chips (Run, Walk, Ride, Strength, Sport, Other), duration, distance.
10. Connect sources: four `SourceCard`s (10.2).
11. Receipts: `ReceiptsTable` for everyone.

Rules: integers 0 to 99,999. Above 60,000 a confirm dialog warns that the day will be flagged. Re-submitting a day replaces it, marks it EDITED and posts an edit event. On success: Coin Drop, `Receipt`, then (in order, if they apply) an inline Leapfrog on a 3-row mini table, one Sticker Slap, one streak tier-up.

**Desktop:** items 1-9 in columns 1-7; sources and receipts in columns 8-12.

### 6.8 Rules `/rules`: "GAME MANUAL"

Perforated `TicketCard`s, single column (max 720px on desktop), Paisa (`wink`) at the top.

1. **The only rule that pays** (`jackpot` face): "Highest total steps from 1 Oct 00:00 to 31 Dec 23:59 IST takes the whole jackpot."
2. **The clock:** a day settles at 10:00 IST the next morning; it locks after 72 hours; the final cut-off is 1 Jan 2027, 12:00 IST; the finale opens at 20:00 IST.
3. **What counts:** one declared primary step source per player for the whole season; sources are never added together.
4. **Proof and edits:** manual entries need a screenshot; every edit is public; days above 60,000 are flagged for the organiser; after lock only the organiser can change a day.
5. **Ties:** equal totals at the cut-off split the pot equally. (This keeps total steps as the only thing that decides money.)
6. **Fair play:** no phone shaking, no step bots, no pets wearing watches. Disputes go to a group vote.
7. **FOR FUN ONLY** (`grape` stub): XP, levels, badges, crowns, bosses, Week Cups, streaks. "None of this touches the pot."
8. **Privacy:** only steps, distance, active minutes, calories and workouts are shown. No routes, no maps.
9. `PotLedger`, then an FAQ accordion.

Organiser must confirm before launch: the final cut-off time, who reviews flagged days, and each player's paid status.

### 6.9 Extra routes

- **`/vs/[a]/[b]`, "TALE OF THE TAPE"** (Phase 3): sunburst VS panel with two avatars; mirrored bars for total, daily average, best day, days won, streak; "days each out-stepped the other"; a two-line `RaceTrace`; catch date. Its `og:image` is `/api/og/ko`. Mobile: single column. Desktop: panel across 12 columns, stats in two mirrored 6-column halves.
- **`/finale`** (Phase 4): locked cabinet with the countdown until 1 Jan 20:00 IST. Then: a 20-second Season Replay, `Podium` rising 3rd, 2nd, 1st, Paisa caught and handed to the winner, Jackpot Rain, pot tiles flipping to the winner's name, and a personal season `StoryDeck` per player. The ranking shown is exactly total steps.
- **`/kitchen-sink`** (dev only): every component, both themes side by side, all three acts.

---

## 7. Component inventory

Props are TypeScript. Every component uses semantic tokens only.

**Primitives**

1. **`Plated`** `{ as?: ElementType; plate?: 2|4|6; radius?: 'tile'|'btn'|'card'|'hero'; face?: 'card'|'frost'|'jackpot'|'pow'|'grape'|'go'|'ko'|'well'; interactive?: boolean; lifted?: boolean; children }`. Wrapper plus plate pseudo-element plus `.face` child. When `interactive`, applies Squish. `lifted` holds the face at `(-4px,-4px)`. The plate never moves.
2. **`Button`** `{ variant: 'coin'|'solid'|'ghost'; tone?: 'jackpot'|'arcade'|'pow'|'ko'; size?: 'md'|'lg'; icon?: LucideIcon; loading?: boolean; disabled?: boolean; onClick }`. `coin` is the primary: `jackpot` face, Titan One label, 52px tall (`lg`) or 44px. `solid` is a plated button in the tone. `ghost` is text with an underline in `arcade`. Loading swaps the label for three bouncing dots; disabled drops the plate and uses 50% opacity.
3. **`Chip`** `{ tone?: 'neutral'|'go'|'ko'|'pow'|'grape'|'jackpot'|'frost'|'fire'|'arcade'; icon?: LucideIcon; selected?: boolean; onClick? }`. Pill, 2px edge, 2px plate when clickable, `label` type, 28px tall (44px hit area). Selected fills `arcade` with paper text.
4. **`IconCoin`** `{ icon: LucideIcon; tone: string; size?: 28|32|36 }`. Circle with 2px edge holding a lucide icon at stroke 2.75.
5. **`Sticker`** `{ tilt?: number; wobble?: boolean; children }`. Adds the white die-cut outline (a 4px white `outline` ring element), ink edge, 4px plate and a rotation clamped to -6..6. `wobble` adds the on-twos loop.
6. **`Sfx`** `{ word: string; tone: 'pow'|'go'|'fire'|'jackpot'|'grape'|'ice'; size?: number }`. The starburst from 4.7. Enters with `bouncy` from scale 0. `role="img"` with the word as its label.
7. **`Rupee`** `{ size?: number }`. The glyph from 4.1 in `currentColor`.
8. **`Odometer`** `{ value: number; kind?: 'steps'|'inr'|'compact'|'pct'; size: 'sm'|'md'|'lg'|'xl'; trend?: 1|0|-1 }`. Wraps `@number-flow/react` with `locales="en-IN"`. Server-renders the final value; rolls only when `value` changes after mount. `compact` uses the k / L helper as a suffix. Exposes the plain value to screen readers.
9. **`FlipTiles`** `{ value: string; size: 'hero'|'sm'; intro?: boolean }`. Split-flap cells for digits; separators and the rupee are static cells. Used only for the pot and the countdown. The cells are `aria-hidden`; a visually hidden span carries the full value. With `intro`, each cell runs 3 flips ending on the real digit.
10. **`Ring`** `{ value: number; goal: number; size?: number; children }`. The gauge from 4.13; fill animates with `glide`; turns `go` at 100% and shows a check coin.
11. **`Sheet`** `{ open; onClose; title?; size?: 'auto'|'tall'; children }`. Mobile: bottom sheet, 28px top radius, drag handle, max 88svh, scrim `#0A0716` at 50%. Desktop: centred modal, 480px. Focus-trapped; Escape closes.
12. **`Toast`** `{ tone; icon; text; action? }`. Bottom-centre above the tab bar; stack of 3; 4s life; swipe to dismiss; `role="status"`.
13. **`Segmented`** `{ options: {id,label,sub?}[]; value; onChange }`. Plated track with a sliding `arcade` thumb (`layoutId`), 44px tall. `sub` renders a caption under the label (used for "decides the pot").
14. **`ForFunStub`** `{ label?: string }`. A 22px-tall perforated ticket, `grape` face, paper `label` text "FOR FUN", tilted -3deg. Sits on the top-right corner of any fun-layer block.
15. **`SectionBand`** `{ tone: 'canvas'|'band'; title: string; accent: string; snowCap?: boolean; children }`. Full-bleed section with a 3px top edge, optional halftone behind the header, and the title as a tilted sticker in the accent colour.
16. **`SnowCap`** `{ level: 1|2|3 }`. The drift from 4.6; purely decorative, `aria-hidden`.
17. **`SpeechBubble`** `{ side: 'left'|'right'; children }`. White plated bubble, 14px radius, 3px edge, a 12px triangular tail; `body` text at 800 weight, 2 lines max.

**Identity**

18. **`StickerAvatar`** `{ player: {index:1..12; initials:string}; size: 20|26|36|48|72|128; crown?: boolean; freshness?: 'today'|'yesterday'|'ghost'; splat?: boolean; ring?: number }`. The die-cut shape with initials and overlays. `ring` (0..1) draws a 3px `arcade` level arc around it on profile sizes only.
19. **`SyncDot`** `{ freshness }`. 10px dot with a 2px edge: `go` if the player has an entry for today, `fire` if only yesterday's exists, `ko` if yesterday is missing after 10:00 IST ("ghosting").
20. **`WhoAreYou`** `{ players; onDone }`. Avatar grid (3 columns), then a 4-digit PIN pad. Three wrong PINs lock for 60s. Sets the session cookie through a server action.
21. **`SettingsSheet`**. Theme (Auto / Day / Night), Chill Mode, Cutscenes on/off, switch player, link to Rules.

**Mascot and scene**

22. **`Paisa`** `{ mood: 'smug'|'hype'|'panic'|'wink'|'sleepy'|'ko'; act: 1|2|3; size?: number; walking?: boolean; prop?: 'flag'; flipTo?: 'back' }`. The rig from 4.2. Mood changes crossfade the face group over 120ms.
23. **`WinterScreen`** `{ act: 1|2|3; sprint?: boolean; children }`. The scene from 4.5 with its ambient loops and pause logic.
24. **`AmbientStickers`** `{ count: number; seed: number }`. Places primitives from 4.12 at seeded positions inside its parent, avoiding a centre exclusion box passed by CSS variables.

**Stakes**

25. **`JackpotMarquee`** `{ pot; players; dayIndex; countdownTo; leader; bubble: {mood, text}; intro: boolean }`. Composes `WinterScreen`, chips, `FlipTiles`, `Countdown`, `Paisa`, `SpeechBubble`, and runs Insert Coin when `intro`.
26. **`Countdown`** `{ to: Date; sprint: boolean; variant: 'tiles'|'text' }`. Days, hours, minutes; seconds in sprint mode. Ticks on a 1s interval that is paused when hidden. `text` variant renders "89d 14h" for the Scorebug.
27. **`Scorebug`** `{ pot; to; leader: {player, lead}; viewerIsLeader }`. A 56px sticky strip, `canvas` fill, 3px bottom edge, three cells split by 2px edges: pot (coin marker + `num-md`), time left (`num-md` + "LEFT"), leader (26px avatar, name, "+3,412"). If the viewer leads, the third cell reads "#1 YOU +3,412 clear". Tapping the pot cell toggles the hero.
28. **`DayStrip`** `{ dayIndex; weeks; eventDays; scrub?: {value, onChange} }`. 92 pips grouped into 14 weeks: past filled `edge`, today `jackpot` with a 2px ring, future hollow; a 14px boss dot (week boss colour) closes each week; event days are 4-point stars. Scrolls horizontally, centred on today. With `scrub`, it is a slider (`role="slider"`, arrow keys step a day).
29. **`Podium`** `{ top3 }`. Three plated blocks (heights 96 / 128 / 72, order 2-1-3) with 48px avatars and totals. Desktop hero and finale only. Blocks rise with `scaleY` from the bottom, 3rd then 2nd then 1st.

**Standings**

30. **`YourMoveCard`** `{ me; nemesis; hunter; leader; coach; streak; paisaMood }`. Layout and maths in 6.2. The disclosure animates height with `snappy`.
31. **`Leaderboard`** `{ rows; viewerId; tab; secondary; status }`. Owns the tabs, the secondary toggle, the `LayoutGroup`, and the expand state (one row open at a time). TODAY tab: sorted by today's steps, primary number = today's steps, a `go` bar behind each row scaled to the day leader, dashed goal line, `Crown` on the current day leader. WEEK tab: Week Cup standings with the rule sentence in the header and a `grape`-tinted top-3 zone.
32. **`LeaderRow`** `{ row; isYou; relation?: 'nemesis'|'hunter'; secondary; expanded }`. 64px plated row. Left column (32px): `RankPlate` over `MoveChip`. Then a 36px avatar with `SyncDot`, name (one line, truncated) with a caption ("today 8,204", or "no sync 26h" in `ko` chip form). Right: total (`num-lg`) over the secondary value (`num-sm`, `text-2`). Your row has a `frost` face and a "YOU" sticker; the nemesis row carries a `pow` "NEMESIS" chip, the hunter row an outlined "HUNTER" chip. Expanded: seven mini heat cells with k values, 7-day average, catch-the-leader pace, hunt status; a FOR FUN line (level, streak, badge count); buttons Profile / Compare / Throw snowball (only when the player is ahead of you).
33. **`RankPlate`** `{ rank; size?: 'sm'|'lg'; money?: boolean }`. A 32x28 tile (56x48 at `lg`), 2px edge, Barlow 800. Rank 1 with `money` shows the rupee coin marker at its corner. Animates with Rank Swap.
34. **`MoveChip`** `{ delta: number }`. 32x16 chip: `go` with lucide `ArrowUp` and the count, `ko` with `ArrowDown`, or a neutral dash. Delta is versus the previous settle.
35. **`MoneyLine`**. A full-width divider under rank 1: 3px dashed `jackpot-deep` line with a centred `jackpot` chip reading "below this line, you are a sponsor".
36. **`CloseBracket`** `{ gap }`. A 2px `pow` bracket on the left edge joining two adjacent rows whose gap is below the chaser's `avg7`, with a chip "CLOSE - 412". Static.
37. **`DockedYouRow`** `{ row }`. A 48px compact copy of your row, fixed above the tab bar while the leaderboard section is in view and your real row is not. Tapping scrolls to it.
38. **`StatusLine`** `{ synced; total; updatedAt; provisional }`. Caption line: a `fire` "PROVISIONAL" chip, "5 of 8 synced today", "updated 12 min ago".
39. **`RivalChip`** `{ kind: 'nemesis'|'hunter'; player; gap; minutes; status }`. Plated mini card: 26px avatar, name, gap (`num-md`), "about 34 min", and a status chip (CLOSING `go`, HOLDING neutral, SLIPPING `ko`, from the viewer's point of view).
40. **`GapBar`** `{ gapNow; gapYesterday }`. A 10px track with two markers (you and the rival); the segment between them is `pow`. A caption says "closed by 420 since yesterday" or "grew by 300".

**Home sections**

41. **`YesterdayStrip`** `{ day; cards }`. Horizontal snap list (cards 248x132) on mobile, grid on desktop. Cards: Day Crown, Biggest Jump (most ranks gained at the settle, else most steps above their own `avg7`), Closest Battle, Boss Report, Group Total (with km). Hidden until one day has settled. Tapping opens `StoryDeck` at that card.
42. **`StoryDeck`** `{ cards; startAt }`. Full-screen tap-through: progress segments on top, tap right to advance, left to go back, 5s auto-advance (paused on hold), each card has a Share button. In calm mode there is no auto-advance.
43. **`BossCard`** `{ boss; hp; maxHp; daysLeft; top3; myDamage; mood }`. `ForFunStub`, `BossBlob` at 120px, name, `HpBar`, "4 days left", top-3 damage dealers, "your damage".
44. **`HpBar`** `{ value; max }`. 20 segments, 3px edge, `grape` fill with stripes; lost segments are `well`. Boss Hit drops the newly lost ones.
45. **`WeekCupCard`** `{ week; rule; rows; viewerId }`. `ForFunStub`, rule name and one-sentence rule, top 3 with medal chips, the viewer's position, days left.
46. **`FeedItem`** `{ event; viewerId }`. Icon coin by type, one announcer sentence with inline 20px avatars, a timestamp caption, `ReactionBar`. Wide variants for overtake, boss report, week clear and edit.
47. **`ReactionBar`** `{ counts; mine; onReact }`. Six icon coins with counts (Odometer `sm`): `Flame`, `ThumbsUp`, `Laugh`, `Skull`, `Snail`, `Snowflake`. Optimistic toggle; one of each per person.

**Race**

48. **`Circuit`** `{ racers; domainMode; replay?; selectedId; onSelect }`. Owns the domain, the single `progress` motion value and the lane list. Positions are plain transforms on HTML elements; nothing re-renders per frame.
49. **`Lane`** `{ racer; x; ghostX; rankText; gapText; selected }`. The fixed left and right columns plus the track cell with ghost, trail and `Sled`. Selected lanes get a 3px `arcade` outline.
50. **`Sled`** `{ player; moving; hasGain; size }`. From 4.4.
51. **`Gate`** `{ label; x }` and **`Ruler`** `{ domain; unit: 'steps'|'km' }`. Gate: two 4px ink posts and a checker banner with the label ("5L"). Ruler: ticks at a "nice" interval giving 4 to 6 labels, `num-sm`.
52. **`ReplayControls`** `{ playing; speed; day; onToggle; onSpeed; onSeek }`. Plated play / pause, speed chip, the `DayStrip` scrubber, and a "LIVE" chip that snaps back to today.
53. **`RacerSheet`** `{ racer; viewer }`. Total, today, 7-day average, gap to you, and "passes Priya around 19 Nov" or "not before the buzzer at this pace".
54. **`RaceTrace`** `{ series; mode: 'field'|'me'; selectedId }`. From 4.13.
55. **`PaceCalculator`** `{ me; field }`. A slider from 5,000 to 30,000 steps a day (step 500). Output sentence: "At 16,000 a day you finish #2, 41,200 behind Rohan." plus a projected-finish list, labelled "A projection. Go ruin it." Others are held at their `avg7`.

**Profile**

56. **`FighterCard`** `{ player; rank; classTag; level; title; freshness }`. Sunburst in `var(--p-tint)`, a 128px avatar, name in Titan One, `RankPlate` `lg`, class tag chip, sync status, Share and Compare buttons.
57. **`StatTile`** `{ label; value; kind; sub? }`. Plated tile: `label` on top, Odometer `md`, optional caption.
58. **`XpBar`** `{ xp; level; nextAt; title }`. Striped `grape` fill with `scaleX` `glide`; "Lv 12 - Pavement Pounder"; "340 XP to Lv 13".
59. **`StreakMeter`** `{ current; longest; flasks; perfect; pending; toKeep? }`. `Flame` by tier, striped `fire` bar toward the next tier, up to two flask coins (lucide `Coffee`), an hourglass coin when a day is pending, a `jackpot`-free white halo ring when perfect.
60. **`Heatmap92`** `{ days; layout: 'weeksAsRows'|'weeksAsCols' }`. Mobile: 7 columns (Mon to Sun) x 14 week rows with a 28px week label column; cells about 34x30, 4px gap, 8px radius, 2px edge. Desktop: 14 columns x 7 rows, cells 36x36. Each cell shows steps in thousands ("12.4", Barlow 600, 13px, ink). Markers: `grape` corner notch (day won), `Coffee` (flask used), `Hourglass` (pending), dashed "?" (missed), `Flame` (30,000+). Future days are dashed outlines. Tap opens `DayPopover`. Arrow keys move focus between cells.
61. **`DayPopover`** `{ day }`. "Day 23 - Fri 23 Oct", steps, km, active minutes, calories, provenance tag, crown, workouts, EDITED flag.
62. **`StepBars`**, **`WeekBars`**, **`Sparkline`**. From 4.13.
63. **`BadgeSticker`** `{ badge; state: 'earned'|'locked'; progress?; size }`. From 4.10. **`BadgeShelf`** `{ earned; upNext }`. **`BadgeSheet`** `{ badge; holders; myProgress }`: large sticker, one-sentence criteria, "held by 2 of 12", holders with dates and a "first" star, progress bar, Share.
64. **`WorkoutLog`** `{ workouts }`. Type filter chips; a totals line; a stacked bar of minutes by type; cards grouped by week (icon coin, title, duration, distance, date, source tag).

**Log**

65. **`Numpad`** `{ value; onChange; max?: number }`. A 3x4 grid of plated keys, 64px tall, Barlow 800 at 28px: digits, "00", backspace. Squish on press; `navigator.vibrate(8)`.
66. **`ImpactLine`** `{ before; after; standings }`. A live sentence under the entry: "+11,204 puts you on 3,12,480. That moves you past Kabir to #3." or "Still 912 behind Priya." Updates on each keystroke, debounced 150ms.
67. **`CoinSlot`** `{ onSubmit; state: 'idle'|'busy'|'done'|'error' }`. The `coin` button with a slot graphic (a 44x8 ink rounded rect) beneath it; runs Coin Drop. Error state shakes `x +/-4px` once and shows the message.
68. **`Receipt`** `{ steps; xpLines; rankChange?; badge?; streakTier? }`. A perforated white ticket that prints the XP breakdown under a `ForFunStub`, with the total steps line first and unstubbed.
69. **`SourceCard`** `{ source; status; lastAt?; steps: string[]; action }`. Icon coin, name, an honest one-line capability, a status chip, a three-step explainer, and the action.
70. **`ReceiptsTable`** `{ entries }`. Everyone's entries: day, player, steps, provenance tag (manual / shortcut / strava / organiser), time, proof thumbnail, EDITED and FLAGGED chips. Filter by player.

**Feed and rules**

71. **`TauntComposer`** `{ targets; defaultTarget; canThrow }`. Target picker (defaults to the nemesis), six canned lines as chips, a text field (80 characters), Send, and "Throw snowball" (one a day, only at someone ahead).
72. **`TicketCard`** `{ number; title; tone?; children }`. Perforated card with a large outlined numeral.
73. **`PotLedger`** `{ players }`. Avatar, name, "₹5,000" and a rotated `go` "PAID" stamp, or a `fire` "PENDING" chip. Total row = the pot.

**Celebration and orchestration**

74. **`WhileYouWereAway`** `{ prev; next; events; viewerId }`. Client-only. Reads `localStorage wa:lastSeen` (`{settledDay, order, totals, eventCursor}`), runs `diffStandings`, plays the replay, ends on the VS frame with the button "REVENGE: 3,412 steps (about 34 min)" (closes and scrolls to `YourMoveCard`) or "LEAPFROG" plus Jackpot-free Snow Pop when the viewer did the passing, and a "Send to group" share button. Writes the new snapshot on close.
75. **`HypeQueue`**. Client-only provider implementing 5.4; exposes `celebrate(moment)`; decides sheet versus toast; honours the Cutscenes setting and calm level.
76. **`Confetti`** `{ kind: 'jackpot'|'snow'; origin? }`. Thin wrapper over `canvas-confetti` with the two presets from 5.5; lazy-loaded; no-ops when calm.

---

## 8. Gamification rules

Everything here is computed by one pure function, `computeSeason(entries, workouts, players, now)`, and is **for fun only**.

### 8.1 XP and levels

| Source | XP |
|---|---|
| Steps | `floor(steps / 100)` |
| Streak multiplier (on step XP only) | `1 + 0.05 * min(streak, 10)`, max x1.5 |
| Goal day (10,000+) | +25 |
| Workout minutes | +1 per minute, capped at 90 a day |
| Same-day sync (entry made before that day ends) | +10 |
| Day Crown | +50 |
| New personal best day (from Day 8) | +40 |
| Boss K.O. | +100 if you dealt at least `HP / players`; +150 more for top damage |
| Week Cup | Gold +150, silver +100, bronze +50 |
| Badges | Common 50, Rare 150, Epic 400, Legendary 1,000, Cursed 0 |

- XP to reach level L: `25 * L * (L - 1)`.
- `level = min(50, floor((1 + sqrt(1 + 0.16 * xp)) / 2))`.
- Expected finishes: about level 19 at 8,000 a day, 32 at 12,000 a day, 41 at 22,000 a day.
- Titles: 1 Rajai Resident, 5 Stroller, 10 Pavement Pounder, 15 Stair Slayer, 20 Cardio Kid, 25 Calves of Steel, 30 Step Sultan, 35 Snow Leopard, 40 Arc Legend, 45 Human Treadmill, 50 Final Form.

### 8.2 Streak and Chai Flask

```
streak = 0; flasks = 0; perfect = true
for each past day d (oldest first):
  if steps[d] >= 10,000:   streak += 1; if streak % 7 == 0: flasks = min(2, flasks + 1)
  else if d has no entry and is not yet locked:   stop (show hourglass; streak is "pending")
  else if flasks > 0:      flasks -= 1; mark d as flask day; perfect = false   // streak unchanged
  else:                    streak = 0
today: if steps[today] >= 10,000, display streak + 1. Today never breaks a streak.
```

Flask days do not count as goal days for badges. Flame tiers at 3, 7, 14, 30, 60, 92.

### 8.3 Class tag (after 14 settled days; first match wins)

| Tag | Rule |
|---|---|
| Metronome | Standard deviation / mean of daily steps below 0.25 |
| Weekend Warrior | Mean of Sat and Sun at least 1.4 x mean of Mon to Fri |
| Sprinter | Best day at least 2.5 x median day |
| Slow Burner | Mean of the last 7 days at least 1.25 x season mean |
| All-Rounder | Otherwise. Before 14 days: Rookie |

### 8.4 Daily events

- **Day Crown:** most steps in a day, awarded at the settle. Ties share it. Feeds "Days won".
- **Overtakes:** `diffStandings(prevSettle, thisSettle)` returns an ordered list of (passer, passed, gap).
- **Nemesis ledger:** settled days on which you out-stepped your current nemesis, shown as "9 of 14".
- **Snowball:** one a day per player, only at someone ahead in the season standings; a `SnowSplat` sits on the target's avatar for 24 hours with the thrower's line. No gameplay effect.
- **Taunts:** three a day, canned or custom (80 characters).

### 8.5 Weekly events

**Boss (co-op).** HP = players x days in the week x 10,000. Every step by anyone is damage. A daily damage report posts at each settle. Mood: `smug` if damage is behind `HP * elapsedFraction`, `enraged` if ahead. Not beaten by the end of the week: "escaped".

| Week | Dates | Boss | Silhouette | Colour | Prop (lucide) |
|---|---|---|---|---|---|
| 0 | 1-4 Oct | Snooze Button | tall | `#6CC4FF` | `AlarmClock` |
| 1 | 5-11 Oct | Sofa Sultan | blob | `#7A5CFF` | `Sofa` |
| 2 | 12-18 Oct | Lord of the Lift | tall | `#8C97B5` | `ArrowUpDown` |
| 3 | 19-25 Oct | Binge Baba | blob | `#2F66F0` | `Tv` |
| 4 | 26 Oct-1 Nov | Auto-wala Temptation | spiky | `#B8E040` | `CarTaxiFront` |
| 5 | 2-8 Nov | Mithai Monster | blob | `#FF5DA2` | `Candy` |
| 6 | 9-15 Nov | Biryani Coma | blob | `#FF8A1F` | `Soup` |
| 7 | 16-22 Nov | Smog Dragon | spiky, horns | `#6B6480` | `Wind` |
| 8 | 23-29 Nov | Shaadi Buffet | tall | `#FF4B3E` | `UtensilsCrossed` |
| 9 | 30 Nov-6 Dec | Deadline Demon | spiky, horns, fangs | `#D65CF0` | `CalendarClock` |
| 10 | 7-13 Dec | Chai-Pakoda Ambush | blob | `#B07A52` | `Coffee` |
| 11 | 14-20 Dec | Fog Phantom | tall | `#DCEBFA` | `CloudFog` |
| 12 | 21-27 Dec | Party Animal | spiky | `#35C9E8` | `PartyPopper` |
| 13 | 28-31 Dec | RAJAI RAKSHAS | blob at 1.15x, horns, fangs | `#7A5CFF` with a 12px diamond quilt line pattern | `BedDouble` |

Icon names are from `lucide-react`; if one has been renamed at build time, use the nearest equivalent.

**Week Cup (individual, medals for the top 3; ties share).** Four rule types rotate so each is learned once and seen three times. All use steps only.

| Rule | Score | Weeks |
|---|---|---|
| Big Week | Week total | 0, 1, 5, 9, 13 |
| Steady Week | Lowest day x 7 (a missing day is 0) | 2, 6, 10 |
| Glow-Up | Week total / (baseline x days in week), shown as a percentage. Baseline = own mean daily steps over all settled days before the week, minimum 3,000 | 3, 7, 11 |
| Buddy Relay | Pairs by season rank at Monday 00:00 IST: rank i with rank n+1-i. Team score = both week totals. With an odd count the middle player pairs with Paisa, whose score is the median week total. Both members get the medal | 4, 8, 12 |

### 8.6 Badges (32)

| # | Badge | Rarity | Glyph | Criteria |
|---|---|---|---|---|
| 1 | Press Start | Common | `Play` | First day with any logged steps |
| 2 | Five Digits | Common | `Footprints` | First day of 10,000+ |
| 3 | Hat-Trick | Common | `Flame` | Streak reaches 3 |
| 4 | Sweat Receipt | Common | `Dumbbell` | First workout logged |
| 5 | Weekender | Common | `CalendarCheck` | 10,000+ on both Saturday and Sunday of one weekend |
| 6 | Lakhpati | Common | `Milestone` | Total reaches 1,00,000 |
| 7 | Clean Sync | Common | `RefreshCw` | 14 consecutive days each logged before that day's settle |
| 8 | Escape Artist | Common | `ArrowUpFromLine` | Leave last place after holding it at 3 or more consecutive settles |
| 9 | Week on Fire | Rare | `Flame` | Streak reaches 7 |
| 10 | Crown Thief | Rare | `Crown` | First Day Crown |
| 11 | Twenty Grand | Rare | `Zap` | A day of 20,000+ |
| 12 | Leapfrog | Rare | `ChevronsUp` | Rank at a settle is 2 or more places better than at the previous settle |
| 13 | Variety Pack | Rare | `Shuffle` | 3 different workout types within one Mon-Sun week |
| 14 | Paanch Lakh | Rare | `Milestone` | Total reaches 5,00,000 |
| 15 | Boss Slayer | Rare | `Swords` | Top damage dealer in a week whose boss was defeated |
| 16 | Photo Finish | Rare | `Camera` | At a settle, be within 100 total steps of an adjacent player |
| 17 | Month MVP | Rare | `Trophy` | Most steps within October, November or December (shows x2, x3 if repeated) |
| 18 | Nemesis Down | Rare | `Target` | Pass a player who was directly ahead of you at 7 or more consecutive settles |
| 19 | Diwali Dash | Rare, event | `Sparkles` | 15,000+ on 8 Nov |
| 20 | Last Dance | Rare, event | `PartyPopper` | 10,000+ on 31 Dec |
| 21 | Fortnight Furnace | Epic | `FlameKindling` | Streak reaches 14 |
| 22 | Thirty Grand | Epic | `Rocket` | A day of 30,000+ |
| 23 | Purple Reign | Epic | `Crown` | Day Crown on 3 consecutive days |
| 24 | Das Lakh Club | Epic | `Mountain` | Total reaches 10,00,000 |
| 25 | Giant Killer | Epic | `Axe` | Take #1 at a settle from a player who held it at 3 or more consecutive settles |
| 26 | Iron Month | Epic | `CalendarDays` | Streak reaches 30 |
| 27 | Underdog Day | Epic | `Dog` | Win a Day Crown while in the bottom half of the season standings at the previous settle |
| 28 | Perfect Arc | Legendary | `Snowflake` | 10,000+ on all 92 days with no Chai Flask used |
| 29 | Pandrah Lakh | Legendary | `MountainSnow` | Total reaches 15,00,000 |
| 30 | Wire to Wire | Legendary | `Flag` | #1 at 30 consecutive settles |
| 31 | Rajai Champion | Cursed | `BedDouble` | A logged day under 2,000 steps |
| 32 | Ghost Mode | Cursed | `Ghost` | A day reaches its 72-hour lock with no entry |

Progress for "Up next" = current value / threshold for threshold badges; 0 or 1 for event badges. No badge needs more than 30,000 steps in a day.

### 8.7 Feed events

Events are written by diff-on-ingest (compute before and after each write, upsert differences) with deterministic keys, so reactions never orphan.

| Type | Key | Icon coin (tone) | Emitted |
|---|---|---|---|
| `overtake` | `overtake:{day}:{passer}:{passed}` | `ChevronsUp` (pow) | At settle |
| `leader` | `leader:{day}:{player}` | `Rupee` (jackpot) | At settle, when #1 changes |
| `crown` | `crown:{day}` | `Crown` (grape) | At settle |
| `badge` | `badge:{badge}:{player}` | badge glyph (rarity) | On ingest |
| `streak` | `streak:{tier}:{player}:{day}` | `Flame` (fire) | On ingest |
| `title` | `title:{level}:{player}` | `Star` (grape) | Every 5 levels |
| `workout` | `workout:{id}` | type icon (arcade) | On ingest |
| `boss_report` | `boss:{week}:{day}` | boss prop (grape) | At settle |
| `boss_end` | `bossend:{week}` | `Swords` or `DoorOpen` (grape) | Week end |
| `week_clear` | `week:{week}` | `Trophy` (grape) | Monday settle |
| `gate` | `gate:{lakh}` | `Flag` (go) | First player through a lakh gate |
| `snowball`, `taunt` | row id | `Snowflake`, `Megaphone` (pow) | On send |
| `edit`, `flag`, `correction` | `edit:{entryId}:{rev}` | `Pencil`, `TriangleAlert`, `Undo2` (fire) | On ingest |
| `ghost` | `ghost:{player}:{day}` | `Ghost` (ko) | Yesterday missing at 10:00 IST |

---

## 9. Microcopy

`{n}` values are always exact and grouped `en-IN`.

### 9.1 Moments

| Key | Copy |
|---|---|
| `rank.up` | "LEAPFROG! You hopped over {name}. He felt that." |
| `rank.down` | "K.O. {name} just walked past you. Literally." |
| `rank.revenge` | "REVENGE: {n} steps (about {m} min)" |
| `leader.new` | "NEW LEADER. {name} is holding the jackpot. For now." |
| `streak.tier` | "COMBO x{n}. Your legs have entered the chat." |
| `streak.risk` | "{n} steps to keep the streak alive. The fridge does not count." |
| `streak.flask` | "You missed yesterday. Chai Flask saved the streak. {n} left." |
| `streak.lost` | "Streak over at {n}. Tomorrow is Day 1 again." |
| `crown.day` | "CROWN STOLEN. {name} took Day {d} with {n}." |
| `boss.hp` | "{boss} has {p}% HP left. Get up. He hates that." |
| `boss.ko` | "{boss} is down. {name} did the most damage: {n}." |
| `boss.escaped` | "{boss} escaped with {p}% HP. He is laughing in the lift." |
| `log.success` | "CHA-CHING. {n} banked." |
| `log.flag` | "{n} is a lot of steps. This day will be flagged for the organiser. Continue?" |
| `ghost` | "GHOST ALERT. {name} has not logged since {day}. Hiding steps or hiding shame?" |
| `provisional` | "PROVISIONAL - {a} of {b} synced today" |
| `money.line` | "below this line, you are a sponsor" |
| `money.footer` | "Badges are for bragging. Steps are for the bank." |
| `forfun` | "FOR FUN" |
| `empty.today` | "No steps yet today. The scoreboard is judging you quietly." |
| `empty.feed` | "Suspiciously quiet. Someone go do something worth gossiping about." |
| `empty.badges` | "No stickers yet. Ten thousand steps fixes that." |
| `error.generic` | "Something tripped. Try that again." |
| `404` | "GAME OVER. This page does not exist. Continue?" (button: "BACK TO HIGH SCORES") |
| `finale.locked` | "The cabinet opens at 8:00 pm on 1 Jan. Bring snacks." |

### 9.2 `YourMoveCard` coaching sentence

| State | Copy |
|---|---|
| Pass now | "Pass {nemesis} right now with {n} steps (about {m} min)." |
| Catch-up | "Walk {n} more today to stay on catch-up pace." |
| Target done | "Today's target is done. Every extra step eats into {leader}'s lead." |
| Leading | "Walk {n} more today to stay out of {hunter}'s reach." |
| Leading, done | "You are #1 and done for today. {hunter} is not." |
| Maths line | "{leader}'s 7-day pace {a} + gap {g} / {d} days = {p} a day." |
| Catch date | "At this pace you pass {nemesis} around {date}." / "Not before the buzzer at this pace." |

### 9.3 Paisa

Hero bubble (first match wins):

| Condition | Mood | Line |
|---|---|---|
| Final 7 days | `panic` | "{d} days left. {leader} can smell me." |
| Leader changed at the last settle | `panic` | "New leader: {leader}. I need to sit down." |
| Viewer is the leader | `wink` | "You are holding me. Do not drop me." |
| Top-2 gap under 2,000 | `hype` | "{leader} leads by {n}. This is getting spicy." |
| Nobody has logged today, before 12:00 IST | `sleepy` | "Nobody has walked yet. I could get used to this." |
| Default | `smug` | "{leader} leads by {n}. Come and get me." |

Mini Paisa on `YourMoveCard` (IST hour and progress to 10,000):

| Condition | Mood |
|---|---|
| Goal met today | `hype` |
| Before 12:00 | `smug` |
| 12:00 to 17:59 and under 50% | `sleepy` |
| 18:00 to 20:59 and under goal | `wink` |
| From 21:00, under goal, streak of 3 or more at risk | `panic` |
| From 21:00, under goal, otherwise | `sleepy` |

### 9.4 Canned taunts

1. "Nice lead, {name}. Shame if someone took an evening walk."
2. "{name}, your phone called. It says it is bored."
3. "Rajai is winning, {name}."
4. "Chal chal, {name}. The jackpot is not walking to you."
5. "I can see you from up here, {name}. Barely."
6. "Third rest day this week, {name}? Bold strategy."

Snowball default line: "Snowball from {thrower}. Cold, like your step count."

---

## 10. Data contract and step ingestion

### 10.1 What components consume

```ts
type DayState = 'future' | 'live' | 'provisional' | 'settled' | 'locked';
type Provenance = 'manual' | 'shortcut' | 'strava' | 'organiser';

interface DayCell { day: number; date: string; state: DayState; steps: number | null;
  km?: number; activeMin?: number; kcal?: number; provenance?: Provenance;
  won: boolean; flask: boolean; pending: boolean; edited: boolean; flagged: boolean; }

interface PlayerView { id: string; slug: string; name: string; initials: string; index: number; // 1..12
  total: number; rank: number; prevRank: number; today: number; avg7: number;
  gapToLeader: number; gapToNext: number; nemesisId?: string; hunterId?: string;
  bestDay: { steps: number; date: string }; daysWon: number;
  freshness: 'today' | 'yesterday' | 'ghost';
  streak: { current: number; longest: number; flasks: number; perfect: boolean; pending: boolean };
  xp: number; level: number; title: string; classTag: string; badges: string[]; days: DayCell[]; }

interface SeasonView { now: string; dayIndex: number; act: 1|2|3; sprint: boolean; pot: number;
  players: PlayerView[]; cumulative: number[][]; // [player][day], for replay and charts
  syncedToday: number; lastSettledDay: number; boss: BossView; weekCup: WeekCupView;
  events: FeedEvent[]; }
```

Stored tables stay raw: `players`, `daily_entries`, `workouts`, `events`, `reactions`, `taunts`, `edit_log`. `computeSeason` runs on the server, is cached under the tag `season`, and is revalidated on every ingest.

### 10.2 Where steps come from (the copy on each `SourceCard`)

Verify each provider's current terms at build time; the product works on day one with the first row alone.

| Source | What it can deliver | Card action |
|---|---|---|
| **Manual entry** (primary) | Works for everyone today: daily total from whichever app is the player's declared source, with a screenshot | The log form itself |
| **Apple Health** | No web API. An iOS Shortcut ("Find Health Samples: Steps, today", then "Get Contents of URL") posts the day's total to the player's personal link nightly | "Copy my link" + 4 illustrated steps. Entries are tagged `shortcut` |
| **Android / Google** | Health Connect lives on the phone and has no web API; the old Google Fit web API is being retired. Use manual entry, or a phone automation app that can post to the same personal link | "Copy my link"; manual is the stated fallback |
| **Strava** (OAuth) | Workouts only (runs, walks, rides, gym). Strava does not provide daily step totals, so it never feeds the total | "Connect Strava". Workouts are tagged `strava` |
| **Garmin Connect** | Garmin's health API is for approved business partners. Garmin users let Garmin share steps to Apple Health or Health Connect and follow those paths, or type the daily total; workouts arrive through Strava | Explainer only |

Ingest endpoint: `POST /api/ingest/[token]` with `{ date, steps, km?, activeMin?, kcal? }`; the per-player token is revocable from settings. A paid aggregator would unify all sources but is not worth the monthly cost for a friends' pot.

---

## 11. Performance, accessibility and QA gates

**Performance budget**
- Animate only `transform` and `opacity` (plus individual `rotate` / `scale`). Never `box-shadow`, `filter`, `backdrop-filter`, layout properties or live SVG filter attributes.
- At most 12 flip cells exist; all other numbers use `Odometer`.
- At most 6 ambient loops on mobile (5.6), paused off-screen and when the tab is hidden.
- `content-visibility: auto` on Home sections 6 to 9 and on Profile sections below the heatmap.
- Confetti runs in a worker; `canvas-confetti` and `StoryDeck` are lazy-loaded.
- Server components fetch and compute; only animated islands are client components.
- Target: 60 fps scroll on Home at 4x CPU throttle. If it fails, remove in this order: sunburst rotation, ambient stickers, near snow layer, bulb chase.

**Accessibility**
- Contrast: body text at least 4.5:1 in both themes; ink on every bright fill.
- Colour is never the only key: shape + initials for identity, numbers in heat cells, icons in chips.
- Flip tiles and digit reels are `aria-hidden` with a visually hidden full value. Rank changes announce through one `aria-live="polite"` region.
- Every sheet traps focus and closes on Escape. Sliders and the heatmap are keyboard-operable.
- Reduced motion and Chill Mode follow the catalogue column in 5.5.

**Release gates (check on `/kitchen-sink` and on Home)**
1. At 360x740 on a repeat visit, the Scorebug, rank, total and coaching sentence are visible without scrolling.
2. At 360x740 on the first visit of the day, rank, total and the coaching sentence are visible without scrolling.
3. Every component renders correctly in Day and Night, and the hero in Acts 1, 2 and 3.
4. No raw hex values and no theme branches in component code.
5. No emoji in the codebase's UI strings or OG templates.
6. Quiet rules 1 to 8 hold on every page.
7. The SEASON tab ranking equals a plain sort by total steps.

---

## 12. Build order (the season is on Day 3)

| Phase | When | Ships |
|---|---|---|
| 1 | This weekend | Tokens, `Plated`, `Button`, `Chip`, `StickerAvatar`, `Odometer`; `computeSeason` core (totals, ranks, gaps, streak, `coach.ts`) with a dummy 92-day fixture and unit tests; `WhoAreYou`; Log (manual entry, backfill of Days 1-3, proof, receipts); Home with Scorebug, `YourMoveCard`, SEASON leaderboard, `MoneyLine`, `StatusLine`; Rules. Day theme only |
| 2 | Week two | The signature layer: `WinterScreen`, `Paisa`, `JackpotMarquee` with Insert Coin, `Sfx`, `SnowCap`; Night Shift; Profile with `Heatmap92` and charts; Feed with reactions and taunts; `WhileYouWereAway` and `HypeQueue`; `/api/og/front` link preview |
| 3 | Week three | Race (Circuit, Replay, Race Trace, Pace Calculator); Badges; Boss and Week Cup; Yesterday strip and `StoryDeck`; snowballs; `/vs`; ingest token and iOS Shortcut; Strava workouts; remaining OG cards |
| 4 | Before December | Act 3 polish (aurora, cape), Sprint mode, `/finale`, personal season stories |