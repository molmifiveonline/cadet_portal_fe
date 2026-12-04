import React, { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import api from "../../lib/utils/apiConfig";

const CadetQueueImportDialog = ({ workbookPath, onClose, onImported }) => {
  const dialogRef = useRef(null);
  const fileRef = useRef(null);
  const titleId = useId();
  const fileId = `${titleId}-file`;
  const [file, setFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importFailure, setImportFailure] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    fileRef.current.focus();
    return () => dialog.close();
  }, []);

  const closeDialog = () => {
    dialogRef.current?.close();
    onClose();
  };

  const importWorkbook = async (event) => {
    event.preventDefault();
    if (!file || importing) return;
    setImportFailure(null);
    setImporting(true);

    let result;
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post(`${workbookPath}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      result = data.data;
    } catch (error) {
      setImportFailure(error.response?.data || { message: "Could not upload the workbook. Try again." });
      return;
    } finally {
      setImporting(false);
    }

    closeDialog();
    toast.success(`Cadets updated: ${result.updated}. Rows skipped: ${result.skipped}.`);
    onImported();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-description`}
      onCancel={(event) => {
        event.preventDefault();
        if (!importing) closeDialog();
      }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <form onSubmit={importWorkbook} aria-busy={importing}>
        <div className="relative border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 id={titleId} className="pr-10 text-lg font-semibold">Import Excel</h2>
          <p id={`${titleId}-description`} className="mt-1 pr-10 text-sm text-slate-600">
            Choose a completed .xlsx workbook downloaded from this recruitment drive.
          </p>
          <Button
            type="button"
            variant="ghost"
            aria-label="Close Import Excel"
            onClick={closeDialog}
            disabled={importing}
            className="absolute right-3 top-3 h-9 w-9 p-0 text-slate-500"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-3 px-5 py-5 sm:px-6">
          <label htmlFor={fileId} className="block text-sm font-medium">Filled recruitment drive workbook</label>
          <Input
            ref={fileRef}
            id={fileId}
            type="file"
            accept=".xlsx"
            disabled={importing}
            className="h-auto min-w-0 py-2 file:mr-3 file:rounded-md file:bg-slate-100 file:px-3 file:py-1.5"
            onChange={(event) => {
              setFile(event.target.files?.[0] || null);
              setImportFailure(null);
            }}
          />
          <p className="text-sm text-slate-600">
            Blank cells keep their saved values. Interviewer names and designations apply to the cadets in this upload.
          </p>
          <p className="text-sm text-slate-600">
            The DATE field at the bottom sets both the Assessment Date and Interview Date for all cadets in the workbook.
          </p>
          {importFailure && (
            <div role="alert" className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">
              <p>{importFailure.message || "Could not import the workbook."}</p>
              {importFailure.errors?.length > 0 && (
                <ul className="max-h-48 list-disc space-y-1 overflow-auto pl-5">
                  {importFailure.errors.map(({ row, field, message }) => (
                    <li key={`${row}-${field}-${message}`}><strong>Row {row} · {field}</strong> · {message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6">
          <Button type="button" variant="outline" onClick={closeDialog} disabled={importing}>Cancel</Button>
          <Button type="submit" disabled={!file || importing}>{importing ? "Importing…" : "Upload and save"}</Button>
        </div>
      </form>
    </dialog>
  );
};

export default CadetQueueImportDialog;
