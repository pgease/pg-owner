import React, { useEffect, useState } from "react";
import { ExternalLink, FileSpreadsheet, Share2 } from "lucide-react";
import { BottomSheet, OutlineButton, PrimaryButton } from "@/mobile/components/ui/Primitives";
import type { SavedFileEventDetail } from "@/lib/fileExport";
import { toast } from "@/components/ui/use-toast";

export function FileSavedSheetHost() {
  const [savedFile, setSavedFile] = useState<SavedFileEventDetail | null>(null);

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<SavedFileEventDetail>).detail;
      if (detail?.filename) {
        setSavedFile(detail);
      }
    };
    window.addEventListener("pgease:file-saved", handler);
    return () => window.removeEventListener("pgease:file-saved", handler);
  }, []);

  const handleOpen = async () => {
    if (!savedFile) return;
    const plugins = (window as any)?.Capacitor?.Plugins;
    try {
      if (plugins?.FileOpener?.open) {
        await plugins.FileOpener.open({
          filePath: savedFile.uri,
          contentType: savedFile.mime.split(";")[0],
        });
        setSavedFile(null);
        return;
      }
      if (plugins?.Share?.share) {
        await plugins.Share.share({
          title: savedFile.filename,
          url: savedFile.uri,
          dialogTitle: "Open or share file",
        });
        setSavedFile(null);
        return;
      }
      toast({ title: "No viewer app found", description: "Use Share to open in another app." });
    } catch {
      toast({
        title: "Could not open file directly",
        description: "Tap Share to open it in Sheets, Excel, or Files.",
      });
    }
  };

  const handleShare = async () => {
    if (!savedFile) return;
    const plugins = (window as any)?.Capacitor?.Plugins;
    try {
      if (plugins?.Share?.share) {
        await plugins.Share.share({
          title: savedFile.filename,
          url: savedFile.uri,
          dialogTitle: "Share exported file",
        });
        setSavedFile(null);
      }
    } catch {
      toast({ title: "Share cancelled or unavailable" });
    }
  };

  return (
    <BottomSheet
      open={Boolean(savedFile)}
      onClose={() => setSavedFile(null)}
      title="File saved"
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <OutlineButton type="button" onClick={() => void handleShare()}>
            <Share2 className="h-4 w-4 shrink-0" />
            <span>Share</span>
          </OutlineButton>
          <PrimaryButton type="button" onClick={() => void handleOpen()}>
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span>Open</span>
          </PrimaryButton>
        </div>
      }
    >
      {savedFile && (
        <div className="flex items-start gap-3">
          <span className="h-11 w-11 rounded-2xl bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[14px] font-semibold text-[var(--ms-ink)] break-all">{savedFile.filename}</p>
            <p className="text-[13px] text-[var(--ms-ink-3)]">
              Saved to {savedFile.locationLabel}. You can open it in Sheets/Excel or share via WhatsApp.
            </p>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
