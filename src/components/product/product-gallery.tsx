"use client";

import { useState } from "react";
import { ProductMedia, type Picture } from "./product-media";

export function ProductGallery({ pictures }: { pictures: Picture[] }) {
  const [selected, setSelected] = useState(0);
  const picture = pictures[selected] ?? pictures[0];
  if (!picture) return null;

  return (
    <div className="grid grid-cols-1 gap-4">
      <ProductMedia picture={picture} priority sizes="(min-width: 768px) 55vw, 100vw" />
      {pictures.length > 1 && (
        <ul className="flex flex-wrap gap-3">
          {pictures.map((option, index) => (
            <li key={index} className="w-20">
              <button
                type="button"
                aria-label={`Show picture ${index + 1} of ${pictures.length}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className="block w-full border-2 border-transparent aria-pressed:border-brown forced-colors:border-[Canvas] forced-colors:aria-pressed:border-[Highlight]"
              >
                <ProductMedia picture={option} decorative sizes="5rem" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
