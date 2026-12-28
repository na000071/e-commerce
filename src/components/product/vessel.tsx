export type VesselShape = "jar" | "bottle" | "bowl" | "pouch";

const drawings: Record<VesselShape, React.ReactNode> = {
  jar: (
    <>
      <rect x="52" y="104" width="96" height="24" rx="3" className="fill-brown" />
      <rect x="46" y="128" width="108" height="76" rx="9" className="fill-terracotta" />
      <rect x="46" y="146" width="108" height="38" className="fill-ivory" />
    </>
  ),
  bottle: (
    <>
      <rect x="86" y="52" width="28" height="30" rx="2" className="fill-brown" />
      <path d="M90 82h20v8c0 10 24 12 24 32v76a6 6 0 0 1-6 6H72a6 6 0 0 1-6-6v-76c0-20 24-22 24-32Z" className="fill-olive" />
      <rect x="66" y="138" width="68" height="42" className="fill-ivory" />
    </>
  ),
  bowl: (
    <>
      <path d="M58 138c6-26 24-36 42-36s36 10 42 36Z" className="fill-brown-soft" />
      <path d="M34 138h132c0 36-24 60-48 60H82c-24 0-48-24-48-60Z" className="fill-terracotta" />
      <rect x="78" y="198" width="44" height="6" className="fill-terracotta-dark" />
    </>
  ),
  pouch: (
    <>
      <path d="M58 84h84l8 114a6 6 0 0 1-6 6H56a6 6 0 0 1-6-6Z" className="fill-olive" />
      <path d="M58 84h84l1.4 20H56.6Z" className="fill-olive-dark" />
      <rect x="68" y="124" width="64" height="48" className="fill-ivory" />
    </>
  ),
};

/** Star on the label, where a real label would carry the logo. */
const labelCentre: Partial<Record<VesselShape, number>> = { jar: 165, bottle: 159, pouch: 148 };

/** Simple drawing that stands in for a product photograph. */
export function Vessel({
  shape,
  alt,
  className,
}: {
  shape: VesselShape;
  /** Leave empty when nearby text already says the same thing. */
  alt: string;
  className?: string;
}) {
  const starY = labelCentre[shape];
  return (
    <svg
      viewBox="0 0 200 250"
      className={className}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
    >
      <ellipse cx="100" cy="205" rx="66" ry="6" className="fill-line" />
      {drawings[shape]}
      {starY && (
        <g fill="none" strokeWidth="1.5" className="stroke-terracotta">
          <rect x="93" y={starY - 7} width="14" height="14" />
          <rect x="93" y={starY - 7} width="14" height="14" transform={`rotate(45 100 ${starY})`} />
        </g>
      )}
    </svg>
  );
}
