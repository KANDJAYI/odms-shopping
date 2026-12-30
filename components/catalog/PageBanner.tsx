import Image from "next/image";

export default function PageBanner({ title, text, image }: { title: string; text?: string; image?: string }) {
  return (
    <div className="relative isolate overflow-hidden bg-night text-white">
      {image && (
        <>
          <Image src={image} alt="" fill preload sizes="(max-width: 767px) 130vw, 100vw" className="-z-20 object-cover object-[85%_50%]" />
          <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#020617_15%,rgb(2_6_23/.62)_55%,rgb(2_6_23/.1))]" />
        </>
      )}
      <div className="wrap flex flex-col justify-end min-h-[13rem] md:min-h-[19rem] py-8 md:py-12">
        <h1 className="display text-[clamp(2.4rem,6vw,4.6rem)]">{title}</h1>
        {text && <p className="mt-3 max-w-md text-white/80 md:text-lg">{text}</p>}
      </div>
    </div>
  );
}
