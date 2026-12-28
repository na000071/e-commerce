import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ArchFrame } from "@/components/ui/arch-frame";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CheckboxField, SelectField, TextField } from "@/components/ui/field";
import { SectionHeading } from "@/components/ui/section-heading";
import { StarMark } from "@/components/ui/star-mark";

export const metadata: Metadata = { title: "Design system" };

const swatches = [
  { name: "Ivory", use: "Page background", className: "bg-ivory" },
  { name: "Sand", use: "Panels and image backgrounds", className: "bg-sand" },
  { name: "Olive", use: "Main buttons", className: "bg-olive" },
  { name: "Terracotta", use: "Accents, never small text", className: "bg-terracotta" },
  { name: "Dark terracotta", use: "Small accent text on ivory", className: "bg-terracotta-dark" },
  { name: "Brown", use: "Text and footer", className: "bg-brown" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-12">
      <h2 className="text-heading">{title}</h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

/** Internal reference for checking components. Not available on the live site. */
export default function DesignSystemPage() {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <Container className="py-16">
      <h1 className="text-title">Design system</h1>
      <p className="mt-4 mb-12 text-brown-soft">Internal reference. Hidden on the live site.</p>

      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-6">
          {swatches.map((swatch) => (
            <li key={swatch.name}>
              <div className={`h-24 border border-line ${swatch.className}`} />
              <p className="mt-2 font-medium">{swatch.name}</p>
              <p className="text-sm text-brown-soft">{swatch.use}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typography">
        <div className="space-y-6">
          <p className="font-serif text-display">Display</p>
          <p className="font-serif text-title">Page and section title</p>
          <p className="font-serif text-heading">Small heading</p>
          <p className="max-w-prose">
            Body text is set in Hanken Grotesk. French accents display correctly: é è ê à ç œ.
          </p>
          <p className="text-sm text-terracotta-dark">Small accent text</p>
        </div>
      </Section>

      <Section title="Section heading">
        <SectionHeading title="A section title">
          An optional introduction sits beneath it in softer brown.
        </SectionHeading>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-4">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button disabled>Disabled</Button>
          <ButtonLink href="/" variant="secondary">
            Link to homepage
          </ButtonLink>
          <div className="bg-olive p-4 [--focus-ring:var(--color-ivory)]">
            <Button variant="light">Light, on dark areas</Button>
          </div>
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid max-w-3xl gap-8 sm:grid-cols-2">
          <TextField label="First name" autoComplete="off" />
          <TextField label="Postal code" hint="For example, K1A 0B1" autoComplete="off" />
          <TextField
            label="Email"
            type="email"
            defaultValue="name@"
            error="Enter a full email address, such as name@example.com."
            autoComplete="off"
          />
          <SelectField label="Sort by">
            <option>Newest</option>
            <option>Price, low to high</option>
          </SelectField>
          <CheckboxField label="In stock only" />
        </div>
      </Section>

      <Section title="Brand shapes">
        <div className="flex flex-wrap items-end gap-12">
          <ArchFrame className="w-56" />
          <StarMark className="size-24 text-terracotta" />
        </div>
      </Section>
    </Container>
  );
}
