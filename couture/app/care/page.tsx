import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
export const metadata: Metadata = { title: "Saree care", description: "How to wear, clean, fold and store silk, zari, organza and cotton sarees.", alternates: { canonical: "/care" } };
export default function Page() {
  return (
    <Prose title="Caring for your saree" lead="Silk is strong but sensitive. Most damage happens in the wardrobe, not while it is being worn.">
      <h2>After wearing</h2><p>Let the saree hang in an airy, shaded place for a few hours before folding it. Keep perfume, deodorant and hairspray away from zari, because they tarnish metal thread.</p>
      <h2>Cleaning</h2><ul><li>Silk and anything with zari: dry clean only.</li><li>Organza and tissue: dry clean, and never wring.</li><li>Cotton and handloom: wash the first few times on its own, by hand, in cold water with a mild detergent, then dry in shade.</li><li>Blot a spill with a clean dry cloth. Don’t rub, and don’t use water on silk.</li></ul>
      <h2>Ironing</h2><p>Use low heat on the reverse side with a cotton cloth between the iron and the saree. Don’t iron directly over zari.</p>
      <h2>Storing</h2><ul><li>Wrap each saree in soft muslin or cotton, never plastic.</li><li>Refold along different lines every few months so the zari doesn’t crack at the crease.</li><li>Keep it away from damp and direct sunlight. If you use neem leaves or cedar, don’t let them touch the silk.</li></ul>
    </Prose>
  );
}
