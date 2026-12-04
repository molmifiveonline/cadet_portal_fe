import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import api from "../../lib/utils/apiConfig";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";

const documentPath = "/onboarding/documents";
const emptyDocument = { name: "", is_active: true };
const isActive = (document) => Number(document.is_active) === 1;

const OnboardingDocumentsDialog = ({ cadet, onClose, onSaved }) => {
  const ref = useRef(null);
  const titleId = useId();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(() => new Set(cadet?.document_checklist?.map(({ id }) => id)));

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await api.get(documentPath);
      setDocuments(response.data.data);
    } catch (error) {
      setLoadError(error.response?.data?.message || "Could not load onboarding documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const close = () => {
    ref.current?.close();
    onClose();
  };

  const assigned = new Map(cadet?.document_checklist?.map((document) => [document.id, document]));
  const choices = documents.filter((document) => isActive(document) || assigned.has(document.id));

  const setDocumentSelected = (id, checked) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const save = async (event) => {
    event.preventDefault();
    if (loading || saving || loadError || (!cadet && !editing)) return;
    setSaving(true);
    setSaveError("");
    try {
      if (editing) {
        const { id, name, is_active } = editing;
        const data = { name, is_active };
        const response = id
          ? await api.put(`${documentPath}/${id}`, data)
          : await api.post(documentPath, data);
        const saved = response.data.data;
        setDocuments((current) => [...current.filter((document) => document.id !== saved.id), saved]
          .sort((first, second) => first.name.localeCompare(second.name)));
        if (cadet) setDocumentSelected(saved.id, true);
        setEditing(null);
        toast.success(cadet ? "Document added to master and selected" : "Document saved");
      } else {
        const response = await api.put(`/onboarding/${cadet.id}/documents`, {
          document_ids: choices.filter(({ id }) => selected.has(id)).map(({ id }) => id),
        });
        onSaved(cadet.id, response.data.data);
        toast.success("Required documents saved");
        close();
      }
    } catch (error) {
      setSaveError(error.response?.data?.message || "Could not save documents.");
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (document) => {
    setSaveError("");
    setEditing({ ...document, is_active: isActive(document) });
  };

  const cancelEditing = () => {
    setEditing(null);
    setSaveError("");
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) close();
      }}
      className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <header className="relative border-b border-slate-200 px-5 py-4 sm:px-6">
        <h2 id={titleId} className="pr-10 text-lg font-semibold">
          {cadet ? "Choose Documents" : "Onboarding Document Master"}
        </h2>
        {cadet && (
          <p className="mt-1 pr-10 text-sm text-slate-600">
            {cadet.name_as_in_indos_cert} · {cadet.cadet_unique_id}
          </p>
        )}
        <Button type="button" variant="ghost" aria-label="Close document dialog" onClick={close}
          disabled={saving} className="absolute right-3 top-3 h-9 w-9 p-0 text-slate-500">
          <X size={20} />
        </Button>
      </header>

      <form onSubmit={save} className="space-y-4 p-5 sm:p-6" aria-busy={loading || saving}>
        {loading && <p role="status" className="text-sm text-slate-600">Loading documents…</p>}
        {loadError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm text-red-700">
            <p>{loadError}</p>
            <Button type="button" variant="outline" size="sm" onClick={load}>Retry</Button>
          </div>
        )}

        {!loading && !loadError && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-700">
              {cadet ? "Required documents for this cadet" : "Documents available for selection"}
            </p>
            <Button type="button" variant="outline" size="sm" disabled={saving || Boolean(editing)}
              onClick={() => startEditing(emptyDocument)}>Add Document</Button>
          </div>
        )}

        {editing && (
          <fieldset disabled={saving} className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3">
            <legend className="px-1 text-sm font-semibold">{editing.id ? "Edit Document" : "New Document"}</legend>
            <label className="block text-sm font-medium">
              Document name
              <Input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                maxLength={150} required className="mt-1 bg-white" />
            </label>
            {!cadet && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-blue-700" checked={editing.is_active}
                  onChange={(event) => setEditing({ ...editing, is_active: event.target.checked })} />
                Active
              </label>
            )}
            {cadet && (
              <p className="text-xs text-slate-600">The new document will be selected here. Use Save Documents to apply the checklist.</p>
            )}
            {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={cancelEditing}>Cancel</Button>
              <Button type="submit" size="sm">
                {saving ? "Saving…" : cadet ? "Add to Master" : "Save Document"}
              </Button>
            </div>
          </fieldset>
        )}

        {!loading && !loadError && cadet && (
          <fieldset aria-label="Required documents" disabled={saving} className="space-y-2">
            {choices.map((document) => (
              <label key={document.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-blue-700" checked={selected.has(document.id)}
                  onChange={(event) => setDocumentSelected(document.id, event.target.checked)}
                />
                <span className="min-w-0 flex-1 break-words">{assigned.get(document.id)?.name || document.name}</span>
                {assigned.get(document.id)?.verified && <span className="text-xs font-semibold text-emerald-700">Verified</span>}
                {!isActive(document) && <span className="text-xs text-slate-500">Inactive</span>}
              </label>
            ))}
            {!choices.length && <p className="text-sm text-slate-600">No documents are available in the master.</p>}
            <p className="pt-1 text-sm text-slate-600">
              {selected.size ? `${selected.size} selected` : "Saving an empty list means no documents are required."}
            </p>
          </fieldset>
        )}

        {!loading && !loadError && !cadet && (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {documents.map((document) => (
              <li key={document.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{document.name}</p>
                  <p className="text-xs text-slate-500">{isActive(document) ? "Active" : "Inactive"}</p>
                </div>
                <Button type="button" variant="ghost" size="sm" disabled={saving}
                  aria-label={`Edit ${document.name}`} onClick={() => startEditing(document)}>Edit</Button>
              </li>
            ))}
          </ul>
        )}

        {!editing && (
          <>
            {saveError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{saveError}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="outline" disabled={saving} onClick={close}>{cadet ? "Cancel" : "Close"}</Button>
              {cadet && (
                <Button type="submit" disabled={loading || saving || Boolean(loadError)}>
                  {saving ? "Saving…" : "Save Documents"}
                </Button>
              )}
            </div>
          </>
        )}
      </form>
    </dialog>
  );
};

export default OnboardingDocumentsDialog;
