import { readImage } from "@/server/catalog/product-images";

/** Product photographs. The same address always holds the same picture, so browsers may keep it. */
export async function GET(_request: Request, { params }: RouteContext<"/images/[id]">): Promise<Response> {
  const image = await readImage((await params).id);
  if (!image) return new Response("Not found.", { status: 404 });
  return new Response(image, {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
