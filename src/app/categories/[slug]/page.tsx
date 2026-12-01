import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategoryById } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { ToolCard } from "@/components/shared/ToolCard";
import { getToolsByCategory } from "@/tools/registry";

export async function generateStaticParams() {
  return CATEGORIES.map((cat) => ({ slug: cat.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryById(slug);
  if (!category) {
    return { title: "Category Not Found" };
  }
  const count = getToolsByCategory(category.id).length;
  return {
    title: category.name,
    description: `${category.description} Explore ${count} privacy-first tools in ${siteConfig.name}.`,
    alternates: { canonical: `/categories/${category.slug}` },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = getCategoryById(slug);
  if (!category) {
    notFound();
  }

  const tools = getToolsByCategory(category.id);

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link href="/" className="hover:text-[var(--text-primary)]">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/explore" className="hover:text-[var(--text-primary)]">
          Categories
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--text-primary)]">{category.name}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)]">
            <CategoryIcon category={category.id} className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {category.name}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {category.description}
            </p>
          </div>
        </div>
        <span className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
          {tools.length} tools
        </span>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} showCategory={false} />
        ))}
      </div>
    </div>
  );
}
