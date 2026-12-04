import React, { useState } from "react";
import { Download, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import Permission from "../../components/common/Permission";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import api from "../../lib/utils/apiConfig";
import CadetQueueImportDialog from "./CadetQueueImportDialog";

const CadetQueueHeader = ({
  title,
  description,
  searchTerm,
  onSearchChange,
  driveId,
  queue,
  readOnly,
  onImported,
  children,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const workbookPath = `/recruitment-drives/${driveId}/assessment-queue`;

  const download = async () => {
    setDownloading(true);
    try {
      const { data, headers } = await api.get(`${workbookPath}/export`, {
        params: { queue },
        responseType: "blob",
      });
      const disposition = headers["content-disposition"];
      const encodedFilename = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const filename = encodedFilename
        ? decodeURIComponent(encodedFilename)
        : disposition?.match(/filename="([^"]+)"/i)?.[1] || `${title}.xlsx`;
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Failed to download recruitment drive Excel:", error);
      toast.error("Failed to download Excel");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center xl:justify-end">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search cadets..."
              value={searchTerm}
              onChange={(event) => onSearchChange(event.target.value)}
              className="pl-10"
            />
          </div>
          {!readOnly && (
            <Permission module="recruitment_drives" action="edit">
              <Button type="button" variant="outline" className="gap-2" onClick={download} disabled={downloading}>
                <Download className="h-4 w-4" />
                {downloading ? "Downloading..." : "Download Excel"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                aria-haspopup="dialog"
                onClick={() => setShowImport(true)}
              >
                <Upload className="h-4 w-4" />
                Import Excel
              </Button>
            </Permission>
          )}
          {children}
        </div>
      </div>

      {!readOnly && showImport && (
        <Permission module="recruitment_drives" action="edit">
          <CadetQueueImportDialog
            workbookPath={workbookPath}
            onClose={() => setShowImport(false)}
            onImported={onImported}
          />
        </Permission>
      )}
    </>
  );
};

export default CadetQueueHeader;
