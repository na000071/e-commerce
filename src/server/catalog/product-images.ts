import "server-only";
import sharp from "sharp";
import { altText, maxImageBytes, maxProductImages } from "@/lib/catalog-input";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { audit, save, type Transaction } from "@/server/change";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { parseInput } from "@/server/validation";

const accepted = new Set(["jpeg", "png", "webp", "avif", "heif"]);
const refused = (message: string) => new AppError("INVALID", "Some details need correcting.", { file: message });

/**
 * Draws the picture again as WebP. That shrinks it, removes hidden details such as where it was
 * taken, and means no file is ever served as it was uploaded.
 */
async function toWebp(upload: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  if (!upload.length) throw refused("Choose a picture.");
  if (upload.length > maxImageBytes) throw refused("This picture is too large. Use one under 4 MB.");
  try {
    const image = sharp(upload, { limitInputPixels: 50_000_000 });
    if (!accepted.has((await image.metadata()).format)) throw new Error("Not a picture we accept.");
    const webp = await image
      .autoOrient()
      .resize({ width: 1600, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    return new Uint8Array(webp);
  } catch {
    throw refused("This file could not be read. Use a JPG, PNG or WebP picture.");
  }
}

const inOrder = (tx: Transaction, productId: string) =>
  tx.productImage.findMany({ where: { productId }, orderBy: [{ position: "asc" }, { id: "asc" }] });

/** One change at a time for each product's pictures. */
const lockProduct = (tx: Transaction, id: string) =>
  tx.$queryRaw<unknown[]>`SELECT 1 FROM "Product" WHERE "id" = ${id} FOR UPDATE`;

export async function addProductImage(
  actor: Actor | null,
  productId: string,
  input: { alt: string; file: Uint8Array },
): Promise<void> {
  requireAdmin(actor);
  const alt = altText.safeParse(input.alt);
  if (!alt.success) throw new AppError("INVALID", "Some details need correcting.", { alt: "Describe the picture." });
  const data = await toWebp(input.file);
  await save(async (tx) => {
    if (!(await lockProduct(tx, productId)).length) throw new AppError("NOT_FOUND", "That product no longer exists.");
    const count = await tx.productImage.count({ where: { productId } });
    if (count >= maxProductImages) throw refused(`A product can have ${maxProductImages} pictures. Remove one first.`);
    const { id } = await tx.productImage.create({
      data: { productId, url: "", alt: alt.data, position: count, file: { create: { data } } },
    });
    await tx.productImage.update({ where: { id }, data: { url: `/images/${id}` } });
    await audit(tx, actor, "image.add", "Product", productId, { alt: alt.data });
  });
}

/** Puts a picture first, which makes it the one shown in the shop's lists. */
export async function makeMainImage(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    const { productId } = await tx.productImage.findUniqueOrThrow({ where: { id } });
    await lockProduct(tx, productId);
    const images = await inOrder(tx, productId);
    const ordered = [id, ...images.map((image) => image.id).filter((other) => other !== id)];
    for (const [position, imageId] of ordered.entries()) {
      await tx.productImage.update({ where: { id: imageId }, data: { position } });
    }
    await audit(tx, actor, "image.main", "Product", productId);
  });
}

export async function describeImage(actor: Actor | null, id: string, alt: string): Promise<void> {
  requireAdmin(actor);
  const text = parseInput(altText, alt);
  await save(async (tx) => {
    const { productId } = await tx.productImage.update({ where: { id }, data: { alt: text } });
    await audit(tx, actor, "image.describe", "Product", productId, { alt: text });
  });
}

export async function removeProductImage(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    const { productId } = await tx.productImage.findUniqueOrThrow({ where: { id } });
    await lockProduct(tx, productId);
    const { alt } = await tx.productImage.delete({ where: { id } });
    for (const [position, image] of (await inOrder(tx, productId)).entries()) {
      await tx.productImage.update({ where: { id: image.id }, data: { position } });
    }
    await audit(tx, actor, "image.remove", "Product", productId, { alt });
  });
}

export async function readImage(id: string): Promise<Uint8Array<ArrayBuffer> | null> {
  return (await db.productImageFile.findUnique({ where: { imageId: id } }))?.data ?? null;
}
