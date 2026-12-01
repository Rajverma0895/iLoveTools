import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolWorkspaceShell } from "@/components/tools/ToolWorkspaceShell";
import { siteConfig } from "@/config/site";
import { getRelatedTools, getToolBySlug, TOOL_REGISTRY } from "@/tools/registry";

export async function generateStaticParams() {
  return TOOL_REGISTRY.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) {
    return { title: "Tool Not Found" };
  }

  return {
    title: tool.name,
    description: `${tool.shortDescription} Runs locally in your browser on ${siteConfig.name}.`,
    keywords: tool.keywords,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: {
      title: `${tool.name} — ${siteConfig.name}`,
      description: tool.shortDescription,
      type: "website",
    },
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) {
    notFound();
  }

  const relatedTools = getRelatedTools(tool, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.name,
    description: tool.description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (Web Browser)",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ToolWorkspaceShell tool={tool} relatedTools={relatedTools} />
    </>
  );
}
