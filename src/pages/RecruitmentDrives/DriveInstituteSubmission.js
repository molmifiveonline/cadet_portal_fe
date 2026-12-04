import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../components/ui/button";
import CadetPreviewModal from "../../components/common/CadetPreviewModal";
import { usePermission } from "../../hooks/usePermission";
import api from "../../lib/utils/apiConfig";
import { downloadWorkbook } from "../../lib/utils/downloadWorkbook";
import { formatTimestampInIndia } from "../../lib/utils/timestampUtils";

const closeStates = new Set(["Closed", "Cancelled"]);
const formatTimestamp = (value) => {
  const { date, time } = formatTimestampInIndia(value);
  return `${date} at ${time} IST`;
};

export default function DriveInstituteSubmission({ drive, onViewCadets, onImported }) {
  const { hasPermission: canEdit } = usePermission("recruitment_drives", "edit");
  const [state, setState] = useState({ loading: true });
  const [revision, setRevision] = useState(0);
  const [review, setReview] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [importing, setImporting] = useState(false);
  const drivePath = `/recruitment-drives/${drive.id}`;
  const { submission, loading, failed } = state;
  const imported = submission?.status === "imported";
  const canImport = canEdit && submission?.status === "pending" && !closeStates.has(drive.status);
  const status = imported ? "Imported" : submission?.has_errors ? "Needs review"
    : submission?.status === "pending" ? "Ready to import" : "Submitted";

  useEffect(() => {
    const controller = new AbortController();
    api.get(`${drivePath}/institute-submission`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setState({ submission: data.data }); })
      .catch(() => { if (!controller.signal.aborted) setState({ failed: true }); });
    return () => controller.abort();
  }, [drivePath, revision]);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadWorkbook(
        `${drivePath}/institute-submission/${submission.id}/download`,
        submission.original_name || "Institute Cadet Details.xlsx",
      );
    } catch {
      toast.error("Could not download the submitted Excel.");
    } finally {
      setDownloading(false);
    }
  };

  const preview = async () => {
    const pending = { loading: true, submission };
    setReview(pending);
    try {
      const { data } = await api.get(`${drivePath}/preview-submit-cadets`, {
        params: { submission_id: submission.id },
      });
      setReview((current) => current === pending ? { ...data, cadets: data.cadets || [], errors: data.errors || [] } : current);
    } catch (error) {
      setReview((current) => current === pending ? {
        submission,
        failed: error.response?.data?.message || "Could not preview the submitted Excel.",
      } : current);
    }
  };

  const confirmImport = async () => {
    setImporting(true);
    try {
      const { data } = await api.post(`${drivePath}/submit-cadets`, { submission_id: review.submission_id });
      const count = data.stats.success;
      toast.success(`Imported ${count} ${count === 1 ? "cadet" : "cadets"} into this drive.`);
      setReview(null);
      onImported();
    } catch (error) {
      const result = error.response?.data;
      setReview((current) => current && {
        ...current,
        importFailure: result?.message || "Could not import the submitted Excel.",
        importErrors: result?.errors || [],
      });
      if (error.response?.status === 409) setRevision((value) => value + 1);
    } finally {
      setImporting(false);
    }
  };

  const rowCount = imported ? submission.imported_count : submission?.row_count;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Institute Cadet Details</h2>
              {submission ? (
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${imported ? "bg-emerald-50 text-emerald-800" : submission.has_errors ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-700"}`}>
                  {status}
                </span>
              ) : null}
            </div>
            {loading ? <p className="mt-1 text-sm text-slate-600">Checking for an institute upload…</p> : null}
            {failed ? (
              <p className="mt-1 text-sm text-slate-600">
                Could not load the submitted Excel.{" "}
                <button type="button" className="font-medium text-blue-700 underline" onClick={() => setRevision((value) => value + 1)}>Retry</button>
              </p>
            ) : null}
            {submission ? (
              <>
                <p className="mt-1 break-all text-sm font-medium text-slate-800">{submission.original_name}</p>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span>Uploaded {formatTimestamp(submission.created_at)}</span>
                  {rowCount !== undefined && rowCount !== null ? (
                    <span>{rowCount} {Number(rowCount) === 1 ? "cadet" : "cadets"}{imported ? " imported" : " in Excel"}</span>
                  ) : null}
                  {imported && submission.imported_at ? <span>Imported {formatTimestamp(submission.imported_at)}</span> : null}
                </p>
              </>
            ) : null}
            {!loading && !failed && !submission ? (
              <p className="mt-1 text-sm text-slate-600">Waiting for the institute to upload cadet details.</p>
            ) : null}
          </div>
        </div>
        {submission ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={download} disabled={downloading}>
              <Download className="mr-2 h-4 w-4" /> {downloading ? "Downloading…" : "Download Submitted Excel"}
            </Button>
            <Button type="button" variant={canImport ? "default" : "outline"} size="sm" onClick={preview}>
              {canImport ? "Preview & Import" : "Preview Excel"}
            </Button>
            {imported ? <Button type="button" size="sm" onClick={onViewCadets}>View Cadets</Button> : null}
          </div>
        ) : null}
      </div>
      {review ? (
        <CadetPreviewModal
          driveName={drive.drive_name}
          review={review}
          importing={importing}
          canImport={canImport && review.submission?.status === "pending"}
          onClose={() => setReview(null)}
          onConfirm={confirmImport}
        />
      ) : null}
    </section>
  );
}
