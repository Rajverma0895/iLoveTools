export type ToolCategoryId =
  | "images"
  | "pdf"
  | "developer"
  | "text"
  | "data"
  | "design"
  | "files"
  | "utilities"
  | "business"
  | "social"
  | "security"
  | "media";

export type FileKind =
  | "image"
  | "pdf"
  | "json"
  | "csv"
  | "xml"
  | "svg"
  | "zip"
  | "text"
  | "markdown"
  | "html"
  | "audio"
  | "video"
  | "binary"
  | "unknown";

export type WorkspacePattern =
  | "image"
  | "pdf"
  | "code"
  | "data"
  | "text"
  | "design"
  | "calculator"
  | "media"
  | "file"
  | "security";

export type PrivacyProcessingMode = "local" | "remote" | "hybrid";

export interface ToolCapabilities {
  offline: boolean;
  batch: boolean;
  preview: boolean;
  worker: boolean;
}

export interface ToolPrivacyInfo {
  processing: PrivacyProcessingMode;
  description: string;
}

export interface ToolFaq {
  q: string;
  a: string;
}

export interface ToolGuide {
  steps: string[];
  limitations: string[];
  faqs: ToolFaq[];
}

export interface ToolMetadata {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  category: ToolCategoryId;
  keywords: string[];
  acceptedFormats?: string[];
  acceptedKinds?: FileKind[];
  outputFormats?: string[];
  workspace: WorkspacePattern;
  capabilities: ToolCapabilities;
  privacy: ToolPrivacyInfo;
  featured?: boolean;
  popularOrder?: number;
  relatedIds: string[];
  guide: ToolGuide;
}

export interface ToolWorkspaceProps {
  tool: ToolMetadata;
  initialFiles?: File[];
  initialText?: string;
}

export interface CategoryDefinition {
  id: ToolCategoryId;
  slug: ToolCategoryId;
  name: string;
  shortName: string;
  description: string;
  iconName: string;
  accentHue: string;
}
