"use client";

import { useState, type ComponentProps } from "react";
import { TextField } from "./field";

/** Showing the password helps people avoid typing mistakes, so it is only asked for once. */
export function PasswordField(props: Omit<ComponentProps<typeof TextField>, "type">) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <div>
      <TextField {...props} type={isVisible ? "text" : "password"} spellCheck={false} autoCapitalize="none" required />
      <button
        type="button"
        onClick={() => setIsVisible(!isVisible)}
        className="min-h-11 text-sm underline underline-offset-4"
      >
        {isVisible ? "Hide" : "Show"} {props.label.toLowerCase()}
      </button>
    </div>
  );
}
