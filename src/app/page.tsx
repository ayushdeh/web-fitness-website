import { getSeason } from "@/lib/data";

/** Placeholder while the Home page is being built. */
export default async function Home() {
  const season = await getSeason();
  return (
    <section className="section">
      <div className="wrap">
        <p className="caption">Day {season.league.dayNumber}. Home page coming up.</p>
      </div>
    </section>
  );
}
