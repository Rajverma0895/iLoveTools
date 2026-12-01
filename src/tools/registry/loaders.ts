import * as React from "react";
import type { ToolWorkspaceProps } from "@/types/tools";

type WorkspaceLoader = () => Promise<{ default: React.ComponentType<ToolWorkspaceProps> }>;

const loadImage = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/ImageWorkspace");
const loadPdf = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/PdfWorkspace");
const loadDeveloper = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/DeveloperWorkspace");
const loadText = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/TextWorkspace");
const loadData = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/DataWorkspace");
const loadDesign = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/DesignWorkspace");
const loadFiles = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/FilesWorkspace");
const loadUtilities = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/UtilitiesWorkspace");
const loadBusiness = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/BusinessWorkspace");
const loadSecurity = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/SecurityWorkspace");
const loadMedia = (): Promise<{ default: React.ComponentType<ToolWorkspaceProps> }> =>
  import("@/components/tools/workspaces/MediaWorkspace");

const LazyImage = React.lazy(loadImage);
const LazyPdf = React.lazy(loadPdf);
const LazyDeveloper = React.lazy(loadDeveloper);
const LazyText = React.lazy(loadText);
const LazyData = React.lazy(loadData);
const LazyDesign = React.lazy(loadDesign);
const LazyFiles = React.lazy(loadFiles);
const LazyUtilities = React.lazy(loadUtilities);
const LazyBusiness = React.lazy(loadBusiness);
const LazySecurity = React.lazy(loadSecurity);
const LazyMedia = React.lazy(loadMedia);

export const TOOL_LOADERS: Record<string, WorkspaceLoader> = {
  "image-compressor": loadImage,
  "image-resizer": loadImage,
  "image-cropper": loadImage,
  "image-rotator": loadImage,
  "image-converter": loadImage,
  "image-metadata-viewer": loadImage,
  "image-metadata-remover": loadImage,
  "image-palette-extractor": loadImage,
  "image-blur-watermark": loadImage,
  "image-base64-converter": loadImage,
  "social-image-resizer": loadImage,

  "pdf-merge": loadPdf,
  "pdf-split": loadPdf,
  "pdf-page-organizer": loadPdf,
  "pdf-to-images": loadPdf,
  "images-to-pdf": loadPdf,
  "pdf-to-text": loadPdf,
  "pdf-metadata-editor": loadPdf,
  "pdf-watermark": loadPdf,
  "pdf-page-numbers": loadPdf,
  "pdf-compressor": loadPdf,

  "json-formatter": loadDeveloper,
  "json-compare": loadDeveloper,
  "json-yaml-converter": loadDeveloper,
  "xml-formatter": loadDeveloper,
  "code-formatter": loadDeveloper,
  "sql-formatter": loadDeveloper,
  "regex-tester": loadDeveloper,
  "jwt-decoder": loadDeveloper,
  "uuid-ulid-generator": loadDeveloper,
  "timestamp-converter": loadDeveloper,
  "cron-expression-builder": loadDeveloper,
  "number-base-slug": loadDeveloper,

  "word-counter": loadText,
  "case-converter": loadText,
  "text-cleaner": loadText,
  "line-tools": loadText,
  "find-and-replace": loadText,
  "markdown-preview": loadText,
  "html-to-text": loadText,
  "unicode-inspector": loadText,
  "social-post-formatter": loadText,
  "hashtag-organizer": loadText,

  "csv-viewer": loadData,
  "csv-json-converter": loadData,
  "json-tree-viewer": loadData,
  "dataset-statistics": loadData,
  "data-cleaner": loadData,
  "csv-compare": loadData,
  "data-chart-generator": loadData,
  "spreadsheet-preview": loadData,

  "color-picker": loadDesign,
  "contrast-checker": loadDesign,
  "gradient-generator": loadDesign,
  "box-shadow-radius": loadDesign,
  "css-layout-playground": loadDesign,
  "design-token-generator": loadDesign,
  "svg-optimizer": loadDesign,
  "favicon-generator": loadDesign,
  "qr-code-generator": loadDesign,
  "og-image-generator": loadDesign,
  "utm-builder": loadDesign,

  "file-type-detector": loadFiles,
  "zip-creator": loadFiles,
  "zip-extractor": loadFiles,
  "file-checksum": loadFiles,
  "binary-hex-viewer": loadFiles,
  "batch-renamer": loadFiles,

  "scientific-calculator": loadUtilities,
  "percentage-calculator": loadUtilities,
  "unit-converter": loadUtilities,
  "date-age-calculator": loadUtilities,
  "loan-emi-calculator": loadUtilities,
  "compound-interest-calculator": loadUtilities,
  "currency-bmi-calculator": loadUtilities,

  "invoice-generator": loadBusiness,
  "profit-margin-markup": loadBusiness,
  "gst-tax-calculator": loadBusiness,
  "break-even-roi-calculator": loadBusiness,
  "salary-commission-calculator": loadBusiness,
  "budget-depreciation-calculator": loadBusiness,

  "password-generator": loadSecurity,
  "password-strength-estimator": loadSecurity,
  "hash-hmac-generator": loadSecurity,
  "csp-header-builder": loadSecurity,
  "text-redaction": loadSecurity,
  "certificate-inspector": loadSecurity,
  "random-generator": loadSecurity,

  "audio-inspector-waveform": loadMedia,
  "audio-trimmer-normalizer": loadMedia,
  "audio-recorder": loadMedia,
  "video-metadata-inspector": loadMedia,
  "video-to-gif": loadMedia,
  "gif-inspector": loadMedia,
};

export const LAZY_TOOL_COMPONENTS: Record<
  string,
  React.LazyExoticComponent<React.ComponentType<ToolWorkspaceProps>>
> = {
  "image-compressor": LazyImage,
  "image-resizer": LazyImage,
  "image-cropper": LazyImage,
  "image-rotator": LazyImage,
  "image-converter": LazyImage,
  "image-metadata-viewer": LazyImage,
  "image-metadata-remover": LazyImage,
  "image-palette-extractor": LazyImage,
  "image-blur-watermark": LazyImage,
  "image-base64-converter": LazyImage,
  "social-image-resizer": LazyImage,

  "pdf-merge": LazyPdf,
  "pdf-split": LazyPdf,
  "pdf-page-organizer": LazyPdf,
  "pdf-to-images": LazyPdf,
  "images-to-pdf": LazyPdf,
  "pdf-to-text": LazyPdf,
  "pdf-metadata-editor": LazyPdf,
  "pdf-watermark": LazyPdf,
  "pdf-page-numbers": LazyPdf,
  "pdf-compressor": LazyPdf,

  "json-formatter": LazyDeveloper,
  "json-compare": LazyDeveloper,
  "json-yaml-converter": LazyDeveloper,
  "xml-formatter": LazyDeveloper,
  "code-formatter": LazyDeveloper,
  "sql-formatter": LazyDeveloper,
  "regex-tester": LazyDeveloper,
  "jwt-decoder": LazyDeveloper,
  "uuid-ulid-generator": LazyDeveloper,
  "timestamp-converter": LazyDeveloper,
  "cron-expression-builder": LazyDeveloper,
  "number-base-slug": LazyDeveloper,

  "word-counter": LazyText,
  "case-converter": LazyText,
  "text-cleaner": LazyText,
  "line-tools": LazyText,
  "find-and-replace": LazyText,
  "markdown-preview": LazyText,
  "html-to-text": LazyText,
  "unicode-inspector": LazyText,
  "social-post-formatter": LazyText,
  "hashtag-organizer": LazyText,

  "csv-viewer": LazyData,
  "csv-json-converter": LazyData,
  "json-tree-viewer": LazyData,
  "dataset-statistics": LazyData,
  "data-cleaner": LazyData,
  "csv-compare": LazyData,
  "data-chart-generator": LazyData,
  "spreadsheet-preview": LazyData,

  "color-picker": LazyDesign,
  "contrast-checker": LazyDesign,
  "gradient-generator": LazyDesign,
  "box-shadow-radius": LazyDesign,
  "css-layout-playground": LazyDesign,
  "design-token-generator": LazyDesign,
  "svg-optimizer": LazyDesign,
  "favicon-generator": LazyDesign,
  "qr-code-generator": LazyDesign,
  "og-image-generator": LazyDesign,
  "utm-builder": LazyDesign,

  "file-type-detector": LazyFiles,
  "zip-creator": LazyFiles,
  "zip-extractor": LazyFiles,
  "file-checksum": LazyFiles,
  "binary-hex-viewer": LazyFiles,
  "batch-renamer": LazyFiles,

  "scientific-calculator": LazyUtilities,
  "percentage-calculator": LazyUtilities,
  "unit-converter": LazyUtilities,
  "date-age-calculator": LazyUtilities,
  "loan-emi-calculator": LazyUtilities,
  "compound-interest-calculator": LazyUtilities,
  "currency-bmi-calculator": LazyUtilities,

  "invoice-generator": LazyBusiness,
  "profit-margin-markup": LazyBusiness,
  "gst-tax-calculator": LazyBusiness,
  "break-even-roi-calculator": LazyBusiness,
  "salary-commission-calculator": LazyBusiness,
  "budget-depreciation-calculator": LazyBusiness,

  "password-generator": LazySecurity,
  "password-strength-estimator": LazySecurity,
  "hash-hmac-generator": LazySecurity,
  "csp-header-builder": LazySecurity,
  "text-redaction": LazySecurity,
  "certificate-inspector": LazySecurity,
  "random-generator": LazySecurity,

  "audio-inspector-waveform": LazyMedia,
  "audio-trimmer-normalizer": LazyMedia,
  "audio-recorder": LazyMedia,
  "video-metadata-inspector": LazyMedia,
  "video-to-gif": LazyMedia,
  "gif-inspector": LazyMedia,
};
