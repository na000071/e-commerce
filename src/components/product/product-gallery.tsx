"use client";

import { useState } from "react";
import type { ProductImage } from "@/server/catalog/types";
import { ProductMedia } from "./product-media";

export function ProductGallery({ images }: { images: ProductImage[] }) {
  const [selected, setSelected] = useState(0);
  const image = images[selected] ?? images[0];
  if (!image) return null;

  return (
    <div className="grid gap-4">
      <ProductMedia image={image} priority sizes="(min-width: 768px) 55vw, 100vw" />
      {images.length > 1 && (
        <ul className="flex flex-wrap gap-3">
          {images.map((option, index) => (
            <li key={index} className="w-20">
              <button
                type="button"
                aria-label={`Show picture ${index + 1} of ${images.length}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className="block w-full border-2 border-transparent aria-pressed:border-brown"
              >
                <ProductMedia image={option} decorative sizes="5rem" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
