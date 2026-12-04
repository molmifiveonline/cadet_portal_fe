import React, { useEffect, useState } from "react";
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileCheck,
  Loader2,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Ship,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import api from "../../lib/utils/apiConfig";
import PageHeader from "../../components/common/PageHeader";
import ConfirmationModal from "../../components/common/ConfirmationModal";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { usePermission } from "../../hooks/usePermission";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { getPageNumbers } from "../../lib/utils/utils";
import OnboardingDocumentsDialog from "./OnboardingDocumentsDialog";

const finalClearance = {
  key: "final_clearance",
  label: "Final Clearance",
  icon: ShieldCheck,
};

const formatDate = (value) => {
  if (!value) return "Date to be added";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString([], {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const VesselAssignment = ({ role, name, type, joiningDate, reportingPort }) => {
  if (!name) return null;
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
      <Ship className="mt-0.5 h-4 w-4 shrink-0 text-[#3a5f9e]" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-[#3a5f9e]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#3a5f9e]">
            {role}
          </span>
          {type && <span className="text-[11px] text-slate-500">{type}</span>}
        </div>
        <p className="mt-1 truncate text-sm font-bold text-slate-800" title={name}>
          {name}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <CalendarDays size={12} /> {formatDate(joiningDate)}
          </span>
          {reportingPort && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} /> {reportingPort}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const ChecklistButton = ({ item, checked, blocked, disabled, saving, onChange }) => {
  const Icon = item.icon;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={item.label}
      title={blocked ? "Choose and verify required documents and allocate a vessel before Final Clearance" : item.label}
      disabled={disabled || blocked || saving}
      onClick={() => onChange(!checked)}
      className={`group flex min-h-[62px] min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-[#3a5f9e]/30 focus:ring-offset-1 disabled:cursor-not-allowed ${
        checked
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : blocked
            ? "border-slate-200 bg-slate-50 text-slate-400"
            : "border-slate-200 bg-white text-slate-600 hover:border-[#3a5f9e]/50 hover:bg-[#3a5f9e]/5"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          checked
            ? "bg-emerald-600 text-white"
            : "border border-slate-200 bg-slate-100 text-slate-500 group-hover:text-[#3a5f9e]"
        }`}
      >
        {saving ? (
          <Loader2 size={14} className="animate-spin" />
        ) : checked ? (
          <Check size={15} strokeWidth={3} />
        ) : blocked ? (
          <Lock size={13} />
        ) : (
          <Icon size={14} />
        )}
      </span>
      <span className="min-w-0 break-words text-xs font-semibold leading-4">
        {item.label}
      </span>
    </button>
  );
};

const Onboarding = () => {
  const { hasPermission: canEdit } = usePermission("onboarding", "edit");
  const [query, setQuery] = useState(() => ({
    search: new URLSearchParams(window.location.search).get("allocation") || "",
    status: "Pending",
    department: "All",
    page: 1,
  }));
  const request = useDebouncedValue(query, 250);
  const [result, setResult] = useState({
    request: null,
    reloadKey: 0,
    error: "",
    data: [],
    pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
    summary: { pending: 0, inProgress: 0, onboarded: 0 },
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(null);
  const [pendingCompletion, setPendingCompletion] = useState(null);
  const [documentDialog, setDocumentDialog] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await api.get("/onboarding", {
          params: { ...request, search: request.search.trim() || undefined },
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setResult({ ...response.data, request, reloadKey, error: "" });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult((current) => ({
            ...current,
            request,
            reloadKey,
            error: error.response?.data?.message || "Failed to load the onboarding queue.",
          }));
        }
      }
    };
    load();
    return () => controller.abort();
  }, [request, reloadKey]);

  const changeFilter = (key, value) => setQuery((current) => ({ ...current, [key]: value, page: 1 }));
  const changePage = (page) => setQuery((current) => ({ ...current, page }));
  const refresh = () => setReloadKey((key) => key + 1);
  const { data: rows, pagination: { page, limit, total, totalPages }, summary: counts, error: loadError } = result;
  const busy = result.request !== query || result.reloadKey !== reloadKey;
  const pageNumbers = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : getPageNumbers(page, totalPages);

  const updateChecklist = async (row, key, checked) => {
    const savingKey = `${row.id}:${key}`;
    try {
      setSaving(savingKey);
      const response = await api.put(`/onboarding/${row.id}/checklist`, {
        [key]: checked,
      });
      const updated = response.data.data;
      refresh();
      if (updated.status === "Onboarded") {
        toast.success(`${row.name_as_in_indos_cert} is now Onboarded`);
        setPendingCompletion(null);
      } else {
        toast.success("Checklist updated");
      }
      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update checklist",
      );
      if (error.response?.status === 409) refresh();
      return false;
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="py-6">
      <PageHeader
        title="Cadet Onboarding"
        subtitle="Complete final checks for cadets admitted to onboarding"
        icon={ClipboardCheck}
      >
        {canEdit && (
          <Button type="button" variant="outline" className="gap-2" onClick={() => setDocumentDialog({})}>
            <ClipboardCheck size={16} /> Onboarding Document Master
          </Button>
        )}
      </PageHeader>

      <section className="mb-5 rounded-xl border border-[#3a5f9e]/20 bg-gradient-to-r from-[#3a5f9e]/10 via-blue-50 to-white px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3a5f9e] px-3 py-1.5 text-white">
            <Ship size={14} /> CTV Assigned
          </span>
          <ChevronRight size={16} className="text-slate-400" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3a5f9e]/20 bg-white px-3 py-1.5 text-[#3a5f9e]">
            <ClipboardCheck size={14} /> Verify Required Documents
          </span>
          <ChevronRight size={16} className="text-slate-400" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-700">
            <BadgeCheck size={14} /> Onboarded
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Cadets enter this queue when a vessel is allocated. Choose and verify each cadet’s required documents, then approve Final Clearance.
        </p>
      </section>

      <section className="mb-5 grid gap-3 sm:grid-cols-3">
        <SummaryCard
          icon={Users}
          label="CTV Assigned"
          value={counts.pending}
          tone="blue"
        />
        <SummaryCard
          icon={ClipboardCheck}
          label="In Progress"
          value={counts.inProgress}
          tone="amber"
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Onboarded"
          value={counts.onboarded}
          tone="emerald"
        />
      </section>

      <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:max-w-xl">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={17}
            />
            <Input
              className="border-slate-300 pl-9 focus-visible:ring-[#3a5f9e]/30"
              placeholder="Search candidate, allocation or vessel"
              value={query.search}
              onChange={(event) => changeFilter("search", event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Select value={query.department} onValueChange={(value) => changeFilter("department", value)}>
              <SelectTrigger
                className="w-full border-slate-300 bg-white sm:w-44"
                aria-label="Filter by department"
              >
                <SelectValue placeholder="All departments" />
              </SelectTrigger>
              <SelectContent align="end" className="z-[100] bg-white">
                <SelectItem value="All">All departments</SelectItem>
                <SelectItem value="Deck">Deck</SelectItem>
                <SelectItem value="Engine">Engine</SelectItem>
              </SelectContent>
            </Select>
            <Select value={query.status} onValueChange={(value) => changeFilter("status", value)}>
              <SelectTrigger
                className="w-full border-slate-300 bg-white sm:w-44"
                aria-label="Filter by onboarding status"
              >
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent align="end" className="z-[100] bg-white">
                <SelectItem value="All">All statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Onboarded">Onboarded</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span aria-live="polite">
            {busy ? "Loading cadets…" : loadError ? "Results unavailable" : total > 0
              ? `Showing ${(page - 1) * limit + 1}–${(page - 1) * limit + rows.length} of ${total} matching cadets`
              : "0 matching cadets"}
          </span>
          {!canEdit && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
              <Lock size={12} /> Read-only access
            </span>
          )}
        </div>
      </section>

      <section className="space-y-3" aria-busy={busy}>
        {!busy && loadError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>{loadError}</p>
            <Button type="button" variant="outline" size="sm" onClick={refresh}>Retry</Button>
          </div>
        )}
        {(!busy && !loadError ? rows : []).map((row) => {
          const locked = row.status === "Onboarded";
          const documents = row.document_checklist;
          const verified = documents?.filter((document) => document.verified).length ?? 0;
          const percent = documents?.length ? Math.round((verified / documents.length) * 100) : 0;
          const documentsVerified = Array.isArray(documents) && verified === documents.length;
          const rowSaving = saving?.startsWith(`${row.id}:`);
          const assignments = [
            row.allocation_status === "Allocated" && {
              role: "Primary",
              name: row.primary_vessel_name,
              type: row.primary_vessel_type,
              joiningDate: row.primary_joining_date,
              reportingPort: row.primary_reporting_port,
            },
            row.secondary_allocation_status === "Allocated" && {
              role: "Secondary",
              name: row.secondary_vessel_name,
              type: row.secondary_vessel_type,
              joiningDate: row.secondary_joining_date,
              reportingPort: row.secondary_reporting_port,
            },
          ].filter(Boolean);
          const clearanceReady = documentsVerified && assignments.length > 0;

          return (
            <article
              key={row.id}
              className={`overflow-hidden rounded-xl border bg-white shadow-sm transition ${
                locked ? "border-emerald-200" : "border-slate-200"
              }`}
            >
              <div className="grid gap-4 p-4 xl:grid-cols-[minmax(220px,0.8fr)_minmax(280px,1fr)_minmax(520px,2fr)] xl:items-center">
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-3 xl:block">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-slate-900" title={row.name_as_in_indos_cert}>
                        {row.name_as_in_indos_cert}
                      </h2>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {row.cadet_unique_id}
                      </p>
                    </div>
                    <StatusBadge status={row.status} className="xl:hidden" />
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <Building2 size={13} className="shrink-0 text-slate-400" />
                      <span className="truncate">{row.institute_name || "Institute not available"}</span>
                    </p>
                    <p className="font-semibold text-[#3a5f9e]">
                      {row.allocation_number} · {row.department}
                      {row.current_rank ? ` · Rank #${row.current_rank}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={row.status} className="mt-3 hidden xl:inline-flex" />
                </div>

                <div className="grid min-w-0 gap-2">
                  {assignments.map((assignment) => (
                    <VesselAssignment key={assignment.role} {...assignment} />
                  ))}
                  {!assignments.length && (
                    <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-3 text-xs font-semibold text-amber-700">
                      Allocated vessel details are unavailable.
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Onboarding Checklist
                    </p>
                    {canEdit && !locked && (
                      <Button type="button" variant="outline" size="sm" disabled={rowSaving}
                        onClick={() => setDocumentDialog({ cadet: row })}>
                        Choose Documents
                      </Button>
                    )}
                  </div>
                  {documents?.length > 0 ? (
                    <>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {documents.map(({ id, name, verified: checked }) => (
                          <ChecklistButton
                            key={id}
                            item={{ label: name, icon: FileCheck }}
                            checked={checked}
                            disabled={locked || !canEdit || rowSaving}
                            saving={saving === `${row.id}:${id}`}
                            onChange={(checked) => updateChecklist(row, id, checked)}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                          <div className="h-full rounded-full bg-[#3a5f9e] transition-all" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-slate-700">
                          {verified} of {documents.length} documents verified
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-600">
                      {documentsVerified ? "No documents required" : "Required documents have yet to be chosen."}
                    </p>
                  )}
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <ChecklistButton
                      item={finalClearance}
                      checked={Number(row.final_clearance) === 1}
                      blocked={!clearanceReady && !locked}
                      disabled={locked || !canEdit || rowSaving}
                      saving={saving === `${row.id}:${finalClearance.key}`}
                      onChange={() => setPendingCompletion(row)}
                    />
                  </div>
                </div>
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs ${locked ? "border-emerald-100 bg-emerald-50/60" : "border-slate-100 bg-slate-50"}`}>
                <span className="text-slate-500">
                  {locked
                    ? `Completed ${formatDateTime(row.completed_at)}${row.completed_by_name ? ` by ${row.completed_by_name}` : ""}`
                    : clearanceReady
                      ? "Ready for Final Clearance"
                      : documentsVerified
                        ? "Allocate a vessel to enable Final Clearance"
                        : "Choose and verify the required documents to enable Final Clearance"}
                </span>
                {locked && (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <Lock size={12} /> Checklist locked
                  </span>
                )}
              </div>
            </article>
          );
        })}

        {!busy && !loadError && !rows.length && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#3a5f9e]/10 text-[#3a5f9e]">
              <ClipboardCheck size={24} />
            </div>
            <h3 className="mt-3 font-bold text-slate-800">
              No candidates found
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Try clearing the search or changing the filters.
            </p>
          </div>
        )}
      </section>

      {totalPages > 1 && !loadError && (
        <nav aria-label="Onboarding pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-sm font-medium text-slate-600">Page {page} of {totalPages}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" disabled={busy || page === 1} onClick={() => changePage(page - 1)}>
              Previous
            </Button>
            {pageNumbers.map((number, index) => number === "..." ? (
              <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-slate-500">…</span>
            ) : (
              <Button key={number} type="button" size="sm" variant={number === page ? "default" : "outline"}
                aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined}
                disabled={busy} onClick={() => changePage(number)}>
                {number}
              </Button>
            ))}
            <Button type="button" size="sm" variant="outline" disabled={busy || page === totalPages} onClick={() => changePage(page + 1)}>
              Next
            </Button>
          </div>
        </nav>
      )}

      {documentDialog && (
        <OnboardingDocumentsDialog
          cadet={documentDialog.cadet}
          onClose={() => setDocumentDialog(null)}
          onSaved={refresh}
        />
      )}

      <ConfirmationModal
        isOpen={Boolean(pendingCompletion)}
        onClose={() => setPendingCompletion(null)}
        onConfirm={() => {
          if (!pendingCompletion) return;
          updateChecklist(pendingCompletion, finalClearance.key, true);
        }}
        title="Complete onboarding?"
        message={
          pendingCompletion
            ? `${pendingCompletion.name_as_in_indos_cert} is ready for Final Clearance. Confirm to mark the cadet as Onboarded and lock the checklist.`
            : ""
        }
        confirmText="Mark as Onboarded"
        isLoading={
          pendingCompletion
            ? saving === `${pendingCompletion.id}:${finalClearance.key}`
            : false
        }
        maxWidthClass="max-w-md"
      />
    </div>
  );
};

const SummaryCard = ({ icon: Icon, label, value, tone }) => {
  const tones = {
    blue: "border-blue-200 bg-blue-50 text-[#3a5f9e]",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  };
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-4 ${tones[tone]}`}>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/80 shadow-sm">
        <Icon size={20} />
      </span>
      <div>
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className="text-xl font-extrabold">{value}</p>
      </div>
    </div>
  );
};

const StatusBadge = ({ status, className = "" }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
      status === "Onboarded"
        ? "bg-emerald-100 text-emerald-700"
        : "bg-amber-100 text-amber-700"
    } ${className}`}
  >
    {status === "Onboarded" ? <CheckCircle2 size={13} /> : <ClipboardCheck size={13} />}
    {status}
  </span>
);

export default Onboarding;
