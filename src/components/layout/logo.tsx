import { Link } from "@/components/ui/link";
import { StarMark } from "@/components/ui/star-mark";
import { site } from "@/content/site";

/** [PLACEHOLDER] Text logo until the real artwork is supplied. */
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 py-2 font-serif text-xl whitespace-nowrap max-[16rem]:whitespace-normal md:text-2xl"
    >
      <StarMark className="size-6 text-terracotta max-[23rem]:hidden md:size-7" />
      {site.name}
    </Link>
  );
}
