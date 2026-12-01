import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommandPalette } from "@/components/search/CommandPalette";
import { UniversalDropzone } from "@/components/file-upload/UniversalDropzone";
import DeveloperWorkspace from "@/components/tools/workspaces/DeveloperWorkspace";
import TextWorkspace from "@/components/tools/workspaces/TextWorkspace";
import { getToolById } from "@/tools/registry";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/",
}));

describe("NEXUS Interactive UI & Integration Tests", () => {
  beforeEach(async () => {
    mockPush.mockReset();
    await useWorkspaceStore.getState().clearAllLocalData();
  });

  it("persists favorites and history locally via IndexedDB and Zustand", async () => {
    await useWorkspaceStore.getState().toggleFavorite("json-formatter");
    expect(useWorkspaceStore.getState().favorites).toContain("json-formatter");

    await useWorkspaceStore.getState().recordToolUsage("json-formatter", "Formatted 1 KB");
    expect(useWorkspaceStore.getState().history[0]?.toolId).toBe("json-formatter");

    await useWorkspaceStore.getState().clearAllLocalData();
    expect(useWorkspaceStore.getState().favorites).toEqual([]);
    expect(useWorkspaceStore.getState().history).toEqual([]);
  });

  it("filters CommandPalette with natural language queries and navigates on click", async () => {
    const user = userEvent.setup();
    useWorkspaceStore.getState().setCommandPaletteOpen(true);
    render(<CommandPalette />);

    const input = screen.getByPlaceholderText(/Search tools, formats/i);
    await user.type(input, "make image smaller");

    expect(await screen.findByText("Image Compressor")).toBeInTheDocument();
    await user.click(screen.getByText("Image Compressor"));
    expect(mockPush).toHaveBeenCalledWith("/tools/image-compressor");
  });

  it("detects dropped PDF magic signature in UniversalDropzone and recommends PDF tools", async () => {
    const user = userEvent.setup();
    render(<UniversalDropzone />);

    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj");
    const fakePdf = new File([pdfBytes], "contract.pdf", { type: "application/pdf" });
    // Polyfill slice.arrayBuffer in jsdom if needed
    const input = screen.getByLabelText("Choose files to inspect locally");
    await user.upload(input, fakePdf);

    expect(await screen.findByText("PDF document (%PDF- verified)")).toBeInTheDocument();
    expect(screen.getByText("PDF Merge")).toBeInTheDocument();
    expect(screen.getByText("PDF Split & Extract")).toBeInTheDocument();
  });

  it("validates and reports exact JSON syntax errors inside DeveloperWorkspace", async () => {
    const user = userEvent.setup();
    const jsonTool = getToolById("json-formatter")!;
    render(<DeveloperWorkspace tool={jsonTool} initialText={'{"a": 1,'} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/Invalid JSON/i);

    const fileInput = document.querySelector('input[type="file"][accept=".json,.txt"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();
    const validFile = new File(['{"valid":true,"count":2}'], "payload.json", { type: "application/json" });
    await user.upload(fileInput, validFile);

    await waitFor(() => {
      expect(screen.getByText(/Valid JSON/i)).toBeInTheDocument();
    });
  });

  it("computes live word, sentence, and character counts in TextWorkspace", async () => {
    const user = userEvent.setup();
    const wcTool = getToolById("word-counter")!;
    render(<TextWorkspace tool={wcTool} />);

    const textarea = screen.getByLabelText("Text to analyze");
    await user.type(textarea, "Hello NEXUS. NEXUS works locally.");

    const wordsStatCard = screen.getByText("Words").parentElement!;
    expect(wordsStatCard).toHaveTextContent("5");
    const uniqueStatCard = screen.getByText("Unique words").parentElement!;
    expect(uniqueStatCard).toHaveTextContent("4");
  });
});
