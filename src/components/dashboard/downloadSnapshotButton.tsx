"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { ReactNode, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadJsonAsFile } from "@/lib/utilities";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

/**
 * Downloads the selected snapshot as a JSON file.
 */
const DownloadSnapshotButton = ({
  globalSummaryData,
}: {
  globalSummaryData: GlobalSummary;
}): ReactNode => {
  const t = useTranslations();
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadJsonAsFile(globalSummaryData, "AURORA_dataset");
      toast.success(t("toast.dataDownload.success"));
    } catch (error) {
      console.error("Error downloading data:", error);
      toast.error(t("toast.dataDownload.error"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Button variant="outline" onClick={download} disabled={downloading}>
      <Download className="mr-2 h-4 w-4" />
      {downloading
        ? t("button.downloadPending")
        : t("dashboard.snapshots.downloadSnapshot")}
    </Button>
  );
};

export { DownloadSnapshotButton };
