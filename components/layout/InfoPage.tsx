export interface InfoSection { title: string; body: React.ReactNode }

export default function InfoPage({ title, intro, sections }: { title: string; intro: string; sections: InfoSection[] }) {
  return (
    <>
      <div className="bg-night text-white">
        <div className="wrap max-w-4xl! py-12 md:py-20">
          <h1 className="display text-[clamp(2.3rem,5.5vw,4.2rem)]">{title}</h1>
          <p className="mt-4 max-w-xl text-white/80 md:text-lg">{intro}</p>
        </div>
      </div>
      <div className="wrap max-w-4xl! py-10 md:py-16 divide-y divide-slate-200">
        {sections.map((s) => (
          <section key={s.title} className="py-7 first:pt-0 grid md:grid-cols-[15rem_1fr] gap-2 md:gap-10">
            <h2 className="text-lg font-semibold tracking-tight leading-snug">{s.title}</h2>
            <div className="leading-relaxed text-slate-700 space-y-3 max-w-prose">{s.body}</div>
          </section>
        ))}
      </div>
    </>
  );
}
