import Link from "next/link";
import { notFound } from "next/navigation";
import { blueprintDocs, getBlueprint } from "@/lib/blueprint";

export function generateStaticParams() {
  return blueprintDocs.map((doc) => ({ slug: doc.slug }));
}

export default async function BlueprintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = getBlueprint(slug);
  if (!doc) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href="/" className="text-sm text-[color:var(--muted)]">
        ← FinPilot
      </Link>
      <h1
        className="mt-6 text-4xl tracking-tight"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {doc.title}
      </h1>
      <p className="mt-4 text-lg text-[color:var(--muted)]">{doc.summary}</p>
      <div className="mt-10 space-y-8">
        {doc.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-xl font-semibold">{section.heading}</h2>
            <p className="mt-2 leading-relaxed text-[color:var(--muted)]">
              {section.body}
            </p>
          </section>
        ))}
      </div>
      <nav className="mt-12 flex flex-wrap gap-3 border-t pt-6" style={{ borderColor: "var(--line)" }}>
        {blueprintDocs.map((item) => (
          <Link
            key={item.slug}
            href={`/blueprint/${item.slug}/`}
            className="rounded-full border px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--line)",
              background:
                item.slug === slug ? "rgba(61, 214, 198, 0.15)" : "transparent",
            }}
          >
            {item.title}
          </Link>
        ))}
      </nav>
    </div>
  );
}
