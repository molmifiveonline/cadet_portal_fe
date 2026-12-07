import React, { useEffect, useId, useRef, useState } from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../components/ui/button";
import api from "../../lib/utils/apiConfig";
import { downloadWorkbook } from "../../lib/utils/downloadWorkbook";
import { formatTimestampInIndia } from "../../lib/utils/timestampUtils";

const uploadDate = (value) => {
  const { date, time } = formatTimestampInIndia(value);
  return `${date} at ${time} IST`;
};

export default function SubmittedCadetCv({ cadet, onClose }) {
  const dialogOnly = Boolean(onClose);
  const [open, setOpen] = useState(dialogOnly);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [preview, setPreview] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const dialogRef = useRef(null);
  const titleId = useId();
  const historyId = useId();
  const basePath = `/cadets/${cadet.id}/cv-submissions`;
  const latest = history?.[0];
  const selected = history?.find(({ id }) => id === selectedId) || latest;
  const selectedPath = selected && `${basePath}/${selected.id}`;
  const activePreview = preview?.path === selectedPath ? preview : null;

  useEffect(() => {
    const controller = new AbortController();
    api.get(basePath, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setHistory(data.data || []);
        setHistoryError(false);
      })
      .catch(() => { if (!controller.signal.aborted) setHistoryError(true); });
    return () => controller.abort();
  }, [basePath, revision]);

  useEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || !selectedPath) return undefined;
    const controller = new AbortController();
    api.get(selectedPath, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setPreview({ path: selectedPath, sections: data.data.sections });
      })
      .catch(() => { if (!controller.signal.aborted) setPreview({ path: selectedPath, failed: true }); });
    return () => controller.abort();
  }, [open, selectedPath, revision]);

  const close = () => {
    setSelectedId("");
    setPreview(null);
    if (dialogOnly) onClose();
    else setOpen(false);
  };

  const download = async (version) => {
    setDownloading(true);
    try {
      await downloadWorkbook(`${basePath}/${version.id}/download`, version.original_name);
    } catch {
      toast.error("Could not download the submitted CV.");
    } finally {
      setDownloading(false);
    }
  };

  const downloadWithPhoto = async () => {
    setDownloadingPdf(true);
    try {
      const [{ data }, { downloadCadetCvPdf }] = await Promise.all([
        api.get(`/cadets/${cadet.id}/cv-profile`),
        import("../../lib/utils/cadetCvPdf"),
      ]);
      downloadCadetCvPdf(data.data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not download the CV with photo.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const retryHistory = () => {
    setHistoryError(false);
    setRevision((value) => value + 1);
  };

  return (
    <>
      {!dialogOnly ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900">Submitted CV</h2>
                {latest ? (
                  <>
                    <p className="mt-1 break-all text-sm font-medium text-slate-800">{latest.original_name}</p>
                    <p className="mt-1 text-xs text-slate-600">Uploaded {uploadDate(latest.created_at)}</p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-slate-600">
                    {historyError ? "Could not load submitted CVs." : history ? "No submitted CV workbook is available for this cadet." : "Checking for submitted CVs…"}
                    {historyError ? (
                      <button type="button" className="ml-2 text-blue-700 underline" onClick={retryHistory}>Retry</button>
                    ) : null}
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {latest ? (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={() => download(latest)} disabled={downloading}>
                    <Download className="mr-2 h-4 w-4" /> {downloading ? "Downloading…" : "Download CV"}
                  </Button>
                  <Button type="button" size="sm" onClick={() => setOpen(true)}>Preview CV</Button>
                </>
              ) : null}
              <Button type="button" variant="outline" size="sm" onClick={downloadWithPhoto} disabled={downloadingPdf}>
                <Download className="mr-2 h-4 w-4" /> {downloadingPdf ? "Preparing PDF…" : "Download CV with Photo"}
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {open ? (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onCancel={(event) => { event.preventDefault(); close(); }}
          className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-3xl overflow-hidden rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
        >
          <div className="flex max-h-[calc(100dvh_-_2rem)] flex-col">
            <header className="flex items-start justify-between gap-4 border-b px-5 py-4">
              <div>
                <h2 id={titleId} className="text-lg font-semibold">Submitted CV</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {cadet.name_as_in_indos_cert}{cadet.cadet_unique_id ? ` · ${cadet.cadet_unique_id}` : ""}
                </p>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label="Close CV preview" onClick={close}>
                <X className="h-5 w-5" />
              </Button>
            </header>
            <div className="min-h-32 space-y-4 overflow-y-auto px-5 py-4">
              {historyError ? (
                <p role="alert" className="text-sm text-red-800">
                  Could not load CV history. <button type="button" className="underline" onClick={retryHistory}>Retry</button>
                </p>
              ) : !history ? <p role="status" className="text-sm text-slate-600">Loading submitted CVs…</p> : null}
              {history?.length > 1 ? (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={historyId} className="text-sm font-medium">CV History</label>
                  <select id={historyId} value={selected.id} onChange={(event) => setSelectedId(event.target.value)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                    {history.map((version, index) => (
                      <option key={version.id} value={version.id}>
                        {index === 0 ? "Latest · " : ""}{uploadDate(version.created_at)} · {version.original_name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {selected ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2">
                  <div className="min-w-0">
                    <p className="break-all text-sm font-medium">{selected.original_name}</p>
                    <p className="text-xs text-slate-600">Uploaded {uploadDate(selected.created_at)}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => download(selected)} disabled={downloading}>
                    <Download className="mr-2 h-4 w-4" /> {downloading ? "Downloading…" : "Download CV"}
                  </Button>
                </div>
              ) : history && !historyError ? <p className="text-sm text-slate-600">No submitted CV workbook is available for this cadet.</p> : null}
              {selected && !activePreview ? <p role="status" className="text-sm text-slate-600">Reading the submitted workbook…</p> : null}
              {activePreview?.failed ? (
                <p role="alert" className="text-sm text-red-800">Could not preview this CV. You can download the original workbook.</p>
              ) : null}
              {activePreview?.sections?.map(({ title, fields }) => (
                <details key={title} open={title === "Basic Details"} className="rounded-lg border border-slate-200 px-3 py-2">
                  <summary className="cursor-pointer text-sm font-semibold">{title}</summary>
                  <dl className="mt-3 grid gap-x-4 gap-y-2 pb-1 sm:grid-cols-2">
                    {fields.map(({ label, value }) => (
                      <div key={label} className="min-w-0">
                        <dt className="text-xs text-slate-600">{label}</dt>
                        <dd className="whitespace-pre-wrap break-words text-sm">{value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ))}
            </div>
          </div>
        </dialog>
      ) : null}
    </>
  );
}
