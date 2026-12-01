import {
  Briefcase,
  Calculator,
  Code2,
  FileText,
  Film,
  FolderArchive,
  Image as ImageIcon,
  Palette,
  Share2,
  ShieldCheck,
  Table2,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { ToolCategoryId } from "@/types/tools";

const ICONS: Record<ToolCategoryId, LucideIcon> = {
  images: ImageIcon,
  pdf: FileText,
  developer: Code2,
  text: Type,
  data: Table2,
  design: Palette,
  files: FolderArchive,
  utilities: Calculator,
  business: Briefcase,
  social: Share2,
  security: ShieldCheck,
  media: Film,
};

export function CategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category: ToolCategoryId;
  className?: string;
}) {
  const Icon = ICONS[category] ?? Code2;
  return <Icon className={className} aria-hidden="true" />;
}
