import { Footprints, Megaphone, Swords } from "lucide-react";

import { Countdown } from "@/components/kit/Countdown";
import { BadgeSticker, BossBlob, Ring, Sled } from "@/components/kit/figures";
import { FlipTiles } from "@/components/kit/FlipTiles";
import { Crown, Flame, MoneyCoin, Rupee, SnowCap } from "@/components/kit/glyphs";
import { Num } from "@/components/kit/Num";
import { Paisa } from "@/components/kit/Paisa";
import { Reveal } from "@/components/kit/Reveal";
import { Sfx } from "@/components/kit/Sfx";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button, Empty, ForFun, IconCoin, MoveChip, RankPlate, SectionTitle, SpeechBubble, StatTile } from "@/components/kit/ui";
import { WinterScreen } from "@/components/kit/WinterScreen";
import { getSeason } from "@/lib/data";
import { competitionEndMs } from "@/lib/dates";
import { BADGES, BOSSES } from "@/lib/game";

export const metadata = { title: "Kit" };

/** Every shared component on one page, for checking both themes and all three acts. Not linked from the site. */
export default async function KitPage() {
  const season = await getSeason();
  const { league } = season;
  const people = Array.from({ length: 12 }, (_, i) => ({ name: ["Ayush", "Kabir", "Rhea", "Arjun", "Meera", "Dev", "Zoya", "Tara", "Isha", "Neil", "Omar", "Priya"][i], colorIndex: i }));

  return (
    <>
      <section className="section">
        <div className="wrap stack !gap-6">
          <SectionTitle title="Hero scene" sub="WinterScreen in each act, with Paisa and the pot tiles" tone="jackpot" />
          <div className="grid gap-6 lg:grid-cols-3">
            {([1, 2, 3] as const).map((act) => (
              <div key={act} data-act={act} style={actVars(act)}>
                <WinterScreen act={act} dayNumber={act * 30} totalDays={92} className="h-[320px]">
                  <div className="flex h-[320px] flex-col items-start gap-2 p-4 pt-6">
                    <span className="chip face-jackpot">Jackpot · winner takes all</span>
                    <FlipTiles value="₹40,000" label="Jackpot: 40,000 rupees" />
                    <Countdown to={competitionEndMs()} serverNow={league.nowMs} />
                    <div className="absolute bottom-3 right-3">
                      <Paisa act={act} mood={act === 1 ? "smug" : act === 2 ? "hype" : "panic"} size={96} flag={act === 3} />
                    </div>
                    <SpeechBubble side="right" className="absolute bottom-24 right-24">
                      Rhea leads by 4,837. Come and get me.
                    </SpeechBubble>
                  </div>
                </WinterScreen>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-band">
        <div className="wrap stack !gap-6">
          <SectionTitle title="Identity" sub="Twelve colour-and-shape pairs, four sizes" tone="pow" />
          <div className="plate pad flex flex-wrap items-end gap-4">
            {people.map((p, i) => (
              <StickerAvatar key={p.name} participant={p} size={i < 4 ? 72 : i < 8 ? 48 : 36} crown={i === 2} freshness={(["today", "yesterday", "ghost"] as const)[i % 3]} />
            ))}
            {people.slice(0, 6).map((p) => (
              <StickerAvatar key={p.name} participant={p} size={20} />
            ))}
          </div>
          <div className="plate pad flex flex-wrap items-end gap-8">
            {people.slice(0, 5).map((p, i) => (
              <Sled key={p.name} participant={p} size={i < 2 ? 64 : 48} gaining={i % 2 === 0} />
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-6">
            {(["smug", "hype", "panic", "wink", "sleepy", "ko"] as const).map((mood, i) => (
              <div key={mood} className="flex flex-col items-center gap-1">
                <Paisa animated mood={mood} act={((i % 3) + 1) as 1 | 2 | 3} size={84} walking={i === 0} />
                <span className="label">{mood}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap stack !gap-6">
          <SectionTitle title="Controls" sub="Buttons, chips, tiles and type" tone="arcade" action={<ForFun />} />
          <div className="flex flex-wrap items-center gap-4">
            <Button tone="coin">Insert coin</Button>
            <Button>Profile</Button>
            <Button tone="pow">Compare</Button>
            <Button tone="arcade">Replay</Button>
            <Button tone="go" size="sm">Small</Button>
            <Button tone="grape" size="sm">For fun</Button>
            <Button href="/kit" size="sm">Link</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">Neutral</span>
            <span className="chip face-go">+1,204</span>
            <span className="chip face-ko">No sync 26h</span>
            <span className="chip face-pow">Nemesis</span>
            <span className="chip face-fire">Provisional</span>
            <span className="chip face-grape">Week Cup</span>
            <span className="chip face-jackpot">Jackpot</span>
            <span className="chip face-frost">You</span>
            <button type="button" className="chip" data-selected="true">Selected</button>
            <button type="button" className="chip">Clickable</button>
            <RankPlate rank={1} money />
            <RankPlate rank={4} />
            <RankPlate rank={7} size="lg" />
            <MoveChip delta={2} />
            <MoveChip delta={-1} />
            <MoveChip delta={0} />
            <IconCoin icon={Footprints} tone="jackpot" />
            <IconCoin icon={Megaphone} tone="pow" size={36} />
            <IconCoin icon={Swords} tone="grape" size={28} />
            <IconCoin name="Ghost" tone="ko" />
            <MoneyCoin size={28} />
            <span className="w-8"><Crown /></span>
            {[0, 1, 2, 3, 4, 5, 6].map((tier) => (
              <Flame key={tier} tier={tier} size={30} />
            ))}
            <Rupee size={30} />
          </div>
          <div className="grid gap-[var(--card-gap)] lg:grid-cols-3">
            <div className="plate pad stack relative">
              <SnowCap />
              <span className="label">Total steps</span>
              <Num value={league.players[0]?.total ?? 0} countUp className="num-xl" />
              <p className="caption">Caption text in the secondary colour. Body copy is Nunito at 600.</p>
              <p>
                <a className="link" href="#">A text link</a>
              </p>
            </div>
            <div className="plate pad stack face-frost">
              <span className="label">Your move</span>
              <div className="flex items-center gap-3">
                <Ring value={7200} goal={10000}>
                  <span className="num text-[18px]">7.2k</span>
                </Ring>
                <p className="text-[17px] font-extrabold leading-snug">
                  Walk <span className="num text-[20px]">2,800</span> more today to stay on catch-up pace.
                </p>
              </div>
              <p className="caption">Caption on a frost face stays ink-toned.</p>
            </div>
            <div className="grid grid-cols-2 gap-[var(--card-gap)]">
              <StatTile label="Daily average" value="12,480" sub="last 7 days" />
              <StatTile label="Best day" value="24,403" sub="13 Nov" />
              <StatTile label="Days won" value="14" tone="grape" />
              <StatTile label="Jackpot" value="₹40,000" tone="jackpot" />
            </div>
          </div>
          <Empty action={<Button tone="coin" size="sm">Insert coin</Button>}>No steps yet today. The scoreboard is judging you quietly.</Empty>
        </div>
      </section>

      <section className="section section-band">
        <div className="wrap stack !gap-6">
          <SectionTitle title="Stickers" sub="Badge frames by rarity, locked state, SFX bursts" tone="grape" action={<ForFun />} />
          <div className="plate pad flex flex-wrap gap-4">
            {BADGES.map((badge, i) => (
              <Reveal key={badge.id} index={i} variant="pop">
                <BadgeSticker id={badge.id} earned={i % 4 !== 3} progress={0.6} size={72} />
              </Reveal>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Sfx word="K.O." tone="pow" size={150} />
            <Sfx word="LEAPFROG" tone="go" size={170} />
            <Sfx word="COMBO x7" tone="fire" size={170} />
            <Sfx word="CHA-CHING" tone="jackpot" size={180} />
            <Sfx word="CROWN" tone="grape" size={150} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap stack !gap-6">
          <SectionTitle title="Bosses" sub="One rig, fourteen weeks" tone="grape" action={<ForFun />} />
          <div className="plate pad flex flex-wrap gap-5">
            {BOSSES.map((boss, i) => (
              <div key={boss.week} className="flex w-[104px] flex-col items-center gap-1 text-center">
                <BossBlob boss={boss} mood={(["idle", "smug", "enraged", "ko"] as const)[i % 4]} size={96} />
                <span className="label">{boss.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** Scopes one act's sky colours to a preview box, since the real page sets them on <html>. */
function actVars(act: 1 | 2 | 3): React.CSSProperties {
  const acts = {
    1: { sky: "linear-gradient(180deg, #3b2f7a 0%, #8a4fa0 38%, #f2788f 72%, #ffc28a 100%)", orb: "#ffe7a3", far: "#6b4e9e", mid: "#9a6fc0" },
    2: { sky: "linear-gradient(180deg, #141b4d 0%, #27348b 40%, #4f6fd0 75%, #a9c8ff 100%)", orb: "#fff6e0", far: "#2b3a8c", mid: "#4259b8" },
    3: { sky: "linear-gradient(180deg, #0b0a24 0%, #151b4f 55%, #23307a 100%)", orb: "#fff6e0", far: "#1a2260", mid: "#2a3a8f" },
  }[act];
  return { "--act-sky": acts.sky, "--act-orb": acts.orb, "--act-hill-far": acts.far, "--act-hill-mid": acts.mid } as React.CSSProperties;
}
