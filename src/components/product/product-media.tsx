import Image from "next/image";
import type { ProductImage } from "@/server/catalog/types";
import { cx } from "@/lib/cx";
import { Vessel } from "./vessel";

/** A product picture in the standard 4:5 tile. */
export function ProductMedia({
  image,
  sizes,
  priority = false,
  decorative = false,
  className,
}: {
  image: ProductImage;
  /** How wide the tile is at each screen size, so browsers download the right file. */
  sizes: string;
  priority?: boolean;
  /** True when the product name sits beside the picture and would be read twice. */
  decorative?: boolean;
  className?: string;
}) {
  const alt = decorative ? "" : image.alt;
  return (
    <div className={cx("relative aspect-[4/5] overflow-hidden bg-sand", className)}>
      {image.kind === "photo" ? (
        <Image src={image.src} alt={alt} fill sizes={sizes} preload={priority} className="object-cover" />
      ) : (
        <Vessel
          shape={image.shape}
          alt={alt}
          className={cx("size-full", image.closeUp && "origin-[50%_66%] scale-[2.4]")}
        />
      )}
    </div>
  );
}
