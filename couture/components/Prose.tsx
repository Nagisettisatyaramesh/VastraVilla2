export function Prose({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section className="wrap grid gap-x-12 pt-[clamp(36px,5vw,80px)] pb-[var(--sec)] md:grid-cols-12">
      <div className="md:col-span-5"><h1 className="h1 md:sticky md:top-28">{title}</h1></div>
      <div className="mt-8 min-w-0 max-w-[66ch] md:col-span-6 md:col-start-7 md:mt-2 [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:font-serif [&_h2]:text-[1.7rem] [&_h2]:leading-tight [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
        {lead && <p className="lead mt-0!">{lead}</p>}{children}
      </div>
    </section>
  );
}
