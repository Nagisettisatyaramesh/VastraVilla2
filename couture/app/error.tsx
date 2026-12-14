"use client";
export default function Failed({ reset }: { error: Error; reset: () => void }) {
  return <section className="wrap py-[clamp(90px,14vw,220px)]"><h1 className="h1">This page didn’t load</h1><p className="lead mt-6 max-w-[42ch] text-soft">We couldn’t reach the boutique’s server. Your bag is safe. Please try again in a moment.</p><button className="btn mt-9" onClick={reset}>Try again</button></section>;
}
