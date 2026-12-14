import { CardSkeletons } from "@/components/product";
export default function Loading() { return <div className="wrap pt-[clamp(36px,6vw,96px)] pb-40" aria-label="Loading sarees"><div className="skeleton h-24 w-2/3" /><div className="mt-20 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4 md:gap-x-6"><CardSkeletons n={8} /></div></div>; }
