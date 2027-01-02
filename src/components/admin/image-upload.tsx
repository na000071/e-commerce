"use client";

import { useState, type ChangeEvent } from "react";
import { maxImageBytes } from "@/lib/catalog-input";
import type { FormAction } from "@/lib/use-form-action";
import { ActionForm, FormText } from "./action-form";

const longestSide = 2400;

/** Phone photographs are often too large to send, and the shop never shows them at full size. */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!blob) throw new Error("The picture could not be made smaller.");
  return new File([blob], "picture.webp", { type: blob.type });
}

export function ImageUpload({ productId, action }: { productId: string; action: FormAction }) {
  const [problem, setProblem] = useState("");

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    setProblem("");
    if (!file || file.size <= maxImageBytes) return;
    try {
      const smaller = await shrink(file);
      if (smaller.size > maxImageBytes) throw new Error("Still too large.");
      const files = new DataTransfer();
      files.items.add(smaller);
      input.files = files.files;
    } catch {
      input.value = "";
      setProblem("This picture is too large. Use a JPG, PNG or WebP under 4 MB.");
    }
  }

  return (
    <ActionForm action={action} submitLabel="Add picture">
      <input type="hidden" name="productId" value={productId} />
      <FormText
        label="New picture"
        name="file"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required
        hint="JPG, PNG or WebP. Upright pictures, 4 wide by 5 tall, fit best."
        onChange={onChange}
      />
      <div role="status" className="font-medium text-error">
        {problem}
      </div>
      <FormText
        label="Description"
        name="alt"
        required
        maxLength={200}
        hint="What the picture shows, for people who can’t see it."
      />
    </ActionForm>
  );
}
