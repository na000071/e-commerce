import { z } from "zod";
import { provinces } from "./canada";
import { maxPasswordLength, minPasswordLength } from "./password-rules";

const text = (max: number, required: string) =>
  z.string(required).trim().min(1, required).max(max, `Use ${max} characters or fewer.`);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .optional()
    .transform((value) => value || null);

export const emailInput = text(254, "Enter your email address.")
  .toLowerCase()
  .pipe(z.email("Enter an email address like name@example.com."));
const existingPassword = z.string().min(1, "Enter your password.").max(maxPasswordLength, "This is too long.");
const newPassword = z
  .string()
  .min(minPasswordLength, `Use at least ${minPasswordLength} characters.`)
  .max(maxPasswordLength, `Use ${maxPasswordLength} characters or fewer.`);

export const nameInput = z.object({ name: text(100, "Enter your name.") });
export const signUpInput = nameInput.extend({ email: emailInput, password: newPassword });
export const signInInput = z.object({ email: emailInput, password: existingPassword });
/** Six digits from an authenticator app, or a backup code such as aB3dE-fG5hJ. */
export const codeInput = z.object({
  code: z
    .string("Enter a code.")
    .transform((value) => value.replace(/\s/g, ""))
    .pipe(z.string().min(1, "Enter a code.").max(20, "This is too long.")),
});
export const passwordInput = z.object({ password: existingPassword });
export const forgotPasswordInput = z.object({ email: emailInput });
export const tokenInput = z.object({ token: z.string().min(1).max(2000) });
export const resetPasswordInput = tokenInput.extend({ newPassword });
export const changePasswordInput = z.object({ currentPassword: existingPassword, newPassword });

/** Canada Post never uses D, F, I, O, Q or U, nor W or Z as the first letter. */
const postalCode = text(10, "Enter a postal code.")
  .transform((value) => value.toUpperCase().replace(/[\s-]/g, ""))
  .refine(
    (value) => /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(value),
    "Enter a Canadian postal code like K1A 0B1.",
  )
  .transform((value) => `${value.slice(0, 3)} ${value.slice(3)}`);

export const addressInput = z.object({
  fullName: text(100, "Enter the name of the person receiving the parcel."),
  line1: text(200, "Enter a street address."),
  line2: optionalText(200),
  city: text(100, "Enter a city or town."),
  region: z.enum(
    provinces.map(({ code }) => code),
    "Choose a province or territory.",
  ),
  postalCode,
  phone: optionalText(30).refine(
    (value) => value === null || (/^[\d\s().+-]+$/.test(value) && value.replace(/\D/g, "").length >= 10),
    "Enter a phone number with its area code.",
  ),
});
