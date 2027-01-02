import { toScriptText } from "@/lib/structured-data";

/** A description for search engines. Browsers never run it. */
export function StructuredData({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toScriptText(data) }} />;
}
