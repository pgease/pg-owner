import { isAppShell } from "@/lib/appShell";
import { toast } from "@/components/ui/use-toast";

export interface SaveFileOptions {
  filename: string;
  mime: string;
  data: string | Blob;
}

export interface SavedFileEventDetail {
  filename: string;
  mime: string;
  uri: string;
  locationLabel: string;
}

export function csvCell(value: unknown): string {
  const s = String(value ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export function buildCsvString(headers: string[], rows: Array<Array<unknown>>): string {
  return [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function stringToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function saveAndShareFile({ filename, mime, data }: SaveFileOptions): Promise<void> {
  const isCsv = mime.toLowerCase().includes("csv");
  const normalizedData =
    typeof data === "string" && isCsv && !data.startsWith("\uFEFF") ? `\uFEFF${data}` : data;

  if (!isAppShell()) {
    const blob =
      normalizedData instanceof Blob ? normalizedData : new Blob([normalizedData], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  const plugins = (window as any)?.Capacitor?.Plugins;
  const filesystem = plugins?.Filesystem;
  if (!filesystem?.writeFile) {
    toast({
      title: "Export unavailable",
      description: "File storage plugin is not ready on this build.",
      variant: "destructive",
    });
    return;
  }

  const base64 =
    normalizedData instanceof Blob
      ? await blobToBase64(normalizedData)
      : stringToBase64(normalizedData);

  let uri = "";
  let locationLabel = "Documents/PG Ease";
  try {
    const res = await filesystem.writeFile({
      path: `PG Ease/${filename}`,
      data: base64,
      directory: "DOCUMENTS",
      recursive: true,
    });
    uri = res?.uri || "";
  } catch {
    const res = await filesystem.writeFile({
      path: filename,
      data: base64,
      directory: "CACHE",
      recursive: true,
    });
    uri = res?.uri || "";
    locationLabel = "App Cache";
  }

  window.dispatchEvent(
    new CustomEvent<SavedFileEventDetail>("pgease:file-saved", {
      detail: { filename, mime, uri, locationLabel },
    }),
  );
}
