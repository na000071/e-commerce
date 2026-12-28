import Image from "next/image";
import type { ProductImage } from "@/server/catalog/types";
import { cx } from "@/lib/cx";
import { placeholderShape } from "./placeholder-shape";
import { Vessel, type VesselShape } from "./vessel";

/** A real photograph, or a drawn stand-in until one is uploaded. */
export type Picture = ProductImage | { placeholder: VesselShape; closeUp?: boolean; alt: string };

export function toPictures(product: { slug: string; name: string }, images: ProductImage[]): Picture[] {
  if (images.length) return images;
  const placeholder = placeholderShape(product.slug);
  return [
    { placeholder, alt: `Placeholder drawing for ${product.name}` },
    { placeholder, closeUp: true, alt: `Placeholder close-up for ${product.name}` },
  ];
}

/** A product picture in the standard 4:5 tile. */
export function ProductMedia({
  picture,
  sizes,
  priority = false,
  decorative = false,
  className,
}: {
  picture: Picture;
  /** How wide the tile is at each screen size, so browsers download the right file. */
  sizes: string;
  priority?: boolean;
  /** True when the product name sits beside the picture and would be read twice. */
  decorative?: boolean;
  className?: string;
}) {
  const alt = decorative ? "" : picture.alt;
  return (
    <div className={cx("relative aspect-[4/5] overflow-hidden bg-sand", className)}>
      {"src" in picture ? (
        <Image src={picture.src} alt={alt} fill sizes={sizes} preload={priority} className="object-cover" />
      ) : (
        <Vessel
          shape={picture.placeholder}
          alt={alt}
          className={cx("size-full", picture.closeUp && "origin-[50%_66%] scale-[2.4]")}
        />
      )}
    </div>
  );
}
