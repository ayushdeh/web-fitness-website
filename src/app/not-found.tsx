import type { Metadata } from "next";
import Link from "next/link";

import { Paisa } from "@/components/kit/Paisa";
import { Button } from "@/components/kit/ui";
import { getSeason } from "@/lib/data";

export const metadata: Metadata = { title: "Game over" };

/** The 404: Paisa is down, and the only way on is back to the table. */
export default async function NotFound() {
  const season = await getSeason();
  return (
    <section className="section">
      <div className="wrap flex flex-col items-center gap-5 py-6 text-center lg:py-10">
        <Paisa mood="ko" act={season.act} size={132} />
        <div>
          <h1 className="display title-xl">Game over</h1>
          <p className="mx-auto mt-3 max-w-[28ch] text-[17px] font-extrabold leading-snug">This page does not exist. Continue?</p>
        </div>
        {/* Not the coin button: jackpot yellow is for money. */}
        <Button tone="arcade" href="/">
          Back to high scores
        </Button>
        <p className="caption">
          Or read{" "}
          <Link href="/rules" className="link">
            the rules
          </Link>{" "}
          while you are lost.
        </p>
      </div>
    </section>
  );
}
