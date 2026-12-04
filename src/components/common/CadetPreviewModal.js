import React, { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { formatDateForDisplay } from "../../lib/utils/dateUtils";

const PAGE_SIZE = 25;

const detailFields = [
  ["date_of_birth", "Date of Birth"], ["roll_no", "Roll No"], ["home_town_or_nearby_airport", "Hometown / Airport"],
  ["passing_out_date", "Passing Out Year"], ["age_when_passing_out", "Age at Passing"], ["batch_rank_out_of_72_cadets", "Batch Rank"],
  ["no_of_arrears", "Number of Arrears"], ["tenth_std_board", "10th Board"], ["tenth_std_pass_out_year", "10th Pass Year"],
  ["tenth_avg_percentage", "10th Average %"], ["tenth_std_maths", "10th Maths"], ["tenth_std_science", "10th Science"],
  ["tenth_std_english", "10th English"], ["twelfth_std_board", "12th Board"], ["twelfth_std_pass_out_year", "12th Pass Year"],
  ["twelfth_pcm_avg_percentage", "12th PCM %"], ["twelfth_std_english", "12th English"], ["twelfth_std_physics", "12th Physics"],
  ["twelfth_std_chemistry", "12th Chemistry"], ["twelfth_std_maths", "12th Maths"], ["imu_rank", "IMU Rank"],
  ["imu_avg_all_semester_percentage", "Semester Average %"],
  ...Array.from({ length: 8 }, (_, i) => [`imu_sem_${i + 1}_percentage`, `Semester ${i + 1} %`]),
  ["weight_in_kgs", "Weight (kg)"], ["height_in_cms", "Height (cm)"], ["bmi", "BMI"],
  ["national_id_number", "Panama ID"], ["nationality", "Nationality"], ["passport_number", "Passport Number"],
  ["any_extra_curricular_achievement", "Extracurricular Achievements"],
];

function Details({ cadet }) {
  const fields = detailFields
    .filter(([key]) => cadet[key] !== undefined && cadet[key] !== null && cadet[key] !== "")
    .map(([key, label]) => [label, key === "date_of_birth" ? formatDateForDisplay(cadet[key]) : cadet[key]]);
  for (const [key, label] of [["ces_test", "CES Test"], ["english_test", "English Test"], ["remarks", "Assessment Remarks"]]) {
    const value = cadet.assessmentData?.[key];
    if (value !== undefined && value !== null && value !== "") fields.push([label, value]);
  }

  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium text-blue-700">More details</summary>
      {fields.length ? (
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="break-words text-sm text-slate-800">{value}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-2 text-sm text-slate-600">No additional details submitted.</p>}
    </details>
  );
}

function ImportErrors({ errors }) {
  if (!errors?.length) return null;
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="font-semibold">{errors.length} {errors.length === 1 ? "issue" : "issues"} in the submitted Excel</p>
      <ul className="mt-1 max-h-36 list-disc space-y-1 overflow-y-auto pl-5">
        {errors.map(({ sheet, row, message }, index) => (
          <li key={index}>
            {row ? <strong>{sheet ? `${sheet}, ` : ""}row {row}. </strong> : null}
            {message}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CadetPreviewModal({ driveName, review, canImport, importing, onClose, onConfirm }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const cadets = review.cadets || [];
  const searchText = search.trim().toLowerCase();
  const matching = cadets.filter(({ name_as_in_indos_cert, email_id, contact_number, rowNumber }) =>
    [name_as_in_indos_cert, email_id, contact_number, rowNumber]
      .some((value) => String(value ?? "").toLowerCase().includes(searchText)));
  const pages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const visible = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!importing) onClose(); }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-5xl overflow-hidden rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <div className="flex max-h-[calc(100dvh_-_2rem)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold">Preview Submitted Excel</h2>
            <p className="mt-1 break-words text-sm text-slate-600">{review.submission?.original_name}</p>
            <p className="mt-1 text-sm text-slate-600">Recruitment drive <strong>{driveName}</strong></p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close Excel preview" disabled={importing} onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </header>
        <div className="min-h-32 space-y-3 overflow-y-auto px-5 py-4" aria-busy={review.loading || importing}>
          {review.loading ? <p role="status" className="text-sm text-slate-600">Reading the submitted Excel…</p> : null}
          {review.failed || review.importFailure ? (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{review.failed || review.importFailure}</p>
          ) : null}
          <ImportErrors errors={[...(review.errors || []), ...(review.importErrors || [])]} />
          {cadets.length ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{matching.length} of {cadets.length} cadets</p>
                <Input
                  aria-label="Search submitted cadets"
                  placeholder="Search name, email, phone, or row"
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                  className="w-full sm:w-72"
                />
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Excel row</TableHead><TableHead>Cadet</TableHead>
                    <TableHead>Contact</TableHead><TableHead>Course</TableHead><TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((cadet) => (
                    <TableRow key={`${cadet.sheetName}:${cadet.rowNumber}`}>
                      <TableCell>{cadet.rowNumber}<div className="text-xs text-slate-500">{cadet.sheetName}</div></TableCell>
                      <TableCell className="font-medium">{cadet.name_as_in_indos_cert || "Name missing"}<div className="text-xs font-normal text-slate-500">{cadet.gender}</div></TableCell>
                      <TableCell>{cadet.email_id || "—"}<div className="text-xs text-slate-500">{cadet.contact_number || "—"}</div></TableCell>
                      <TableCell>{cadet.course || "—"}</TableCell>
                      <TableCell className="min-w-32 max-w-80"><Details cadet={cadet} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {!matching.length ? <p className="text-sm text-slate-600">No cadets match your search.</p> : null}
              {pages > 1 ? (
                <div className="flex items-center justify-end gap-2">
                  <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <span className="text-sm text-slate-600">Page {page} of {pages}</span>
                  <Button variant="outline" size="sm" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              ) : null}
            </>
          ) : !review.loading && !review.failed ? (
            <p className="text-sm text-slate-600">No cadet rows were found in this workbook.</p>
          ) : null}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t px-5 py-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={importing}>Close</Button>
          {canImport ? (
            <Button
              type="button"
              onClick={onConfirm}
              disabled={importing || review.loading || !cadets.length || Boolean(review.errors?.length)}
            >
              {importing ? "Importing…" : "Import Cadets to Drive"}
            </Button>
          ) : null}
        </footer>
      </div>
    </dialog>
  );
}
