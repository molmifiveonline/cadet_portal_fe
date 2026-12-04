import React, { useEffect, useId, useRef, useState } from 'react';
import { UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import api, { resolveUploadUrl } from '../../lib/utils/apiConfig';
import { cadetPhotoAccept, useCadetPhoto } from '../../hooks/useCadetPhoto';

export default function ShortlistCvUploadDialog({ cadet, driveId, onClose, onSubmitted }) {
  const dialogRef = useRef(null);
  const photoInputRef = useRef(null);
  const titleId = useId();
  const [workbook, setWorkbook] = useState(null);
  const { selectedFile, previewUrl, photoError, preparingPhoto, choosePhoto, clearPhoto } = useCadetPhoto();
  const [failedPreview, setFailedPreview] = useState(null);
  const [submissionError, setSubmissionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const currentPhoto = resolveUploadUrl(cadet.photo_path);
  const preview = previewUrl || currentPhoto;
  const canSubmit = Boolean(workbook || selectedFile) && !preparingPhoto && !submitting;
  const submitLabel = workbook
    ? (selectedFile ? 'Submit CV & Photo' : 'Submit CV')
    : (selectedFile ? 'Save Photo' : 'Submit');

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmissionError('');
    const data = new FormData();
    if (workbook) data.append('file', workbook);
    if (driveId) data.append('drive_id', driveId);
    if (selectedFile) data.append('photo', selectedFile);

    let response;
    try {
      response = await api.post(`/cadets/${cadet.id}/cv-template-upload`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (error) {
      const { errors, message } = error.response?.data || {};
      setSubmissionError(Array.isArray(errors) && errors.length ? errors.join('\n') : message || 'Could not save your submission. Try again.');
      setSubmitting(false);
      return;
    }

    toast.success(response.data?.message || (workbook ? 'CV submitted.' : 'Profile photo saved.'));
    onClose();
    onSubmitted();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) onClose();
      }}
      className='m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50'
    >
      <form onSubmit={submit} aria-busy={submitting}>
        <header className='relative border-b border-slate-200 px-5 py-4 sm:px-6'>
          <h2 id={titleId} className='pr-10 text-lg font-semibold'>Submit CV &amp; Photo</h2>
          <p className='mt-1 pr-10 text-sm text-slate-600'>
            {cadet.name_as_in_indos_cert}{cadet.cadet_unique_id && ` · ${cadet.cadet_unique_id}`}
          </p>
          <Button type='button' variant='ghost' aria-label='Close CV upload' onClick={onClose} disabled={submitting} className='absolute right-3 top-3 h-9 w-9 p-0'>
            <X size={18} />
          </Button>
        </header>

        <div className='space-y-5 px-5 py-5 sm:px-6'>
          <div className='space-y-2'>
            <label htmlFor={`${titleId}-workbook`} className='block text-sm font-medium'>Completed Excel CV</label>
            <Input
              id={`${titleId}-workbook`}
              type='file'
              accept='.xlsx'
              disabled={submitting}
              className='h-auto py-2 file:mr-3 file:rounded-md file:bg-slate-100 file:px-3 file:py-1.5'
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                if (file && !/\.xlsx$/i.test(file.name)) {
                  event.target.value = '';
                  setWorkbook(null);
                  setSubmissionError('Choose the completed .xlsx CV.');
                  return;
                }
                setWorkbook(file);
                setSubmissionError('');
              }}
            />
            <p className='text-xs text-slate-600'>You can submit the CV and photo separately or together.</p>
          </div>

          <section className='grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-4 rounded-lg border border-slate-200 p-3 sm:p-4'>
            <div className='flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md bg-slate-100 text-slate-400'>
              {preview && failedPreview !== preview ? (
                <img key={preview} src={preview} alt={selectedFile ? 'Selected cadet photo preview' : 'Current cadet photo'} onError={() => setFailedPreview(preview)} className='h-full w-full object-contain' />
              ) : <UserRound size={28} aria-hidden='true' />}
            </div>
            <div className='min-w-0 space-y-2'>
              <h3 className='text-sm font-medium'>Cadet Photo <span className='font-normal text-slate-500'>(optional)</span></h3>
              <p className='text-xs text-slate-600'>Image files up to 2 MB. {currentPhoto && 'The current photo is kept unless you choose a replacement.'}</p>
              <input ref={photoInputRef} type='file' accept={cadetPhotoAccept} aria-label='Choose cadet photo' className='hidden' disabled={submitting} onChange={(event) => { setSubmissionError(''); choosePhoto(event); }} />
              <div className='flex flex-wrap gap-2'>
                <Button type='button' size='sm' variant='outline' onClick={() => photoInputRef.current.click()} disabled={submitting}>
                  {currentPhoto || selectedFile ? 'Replace Photo' : 'Upload Photo'}
                </Button>
                {(selectedFile || preparingPhoto || photoError) && (
                  <Button type='button' size='sm' variant='ghost' onClick={() => { clearPhoto(); setSubmissionError(''); }} disabled={submitting}>
                    {currentPhoto ? 'Keep Current Photo' : 'Remove Selection'}
                  </Button>
                )}
              </div>
              {preparingPhoto && <p role='status' className='text-xs text-slate-600'>Preparing photo…</p>}
              {selectedFile && <p className='truncate text-xs text-slate-600' title={selectedFile.name}>{selectedFile.name}</p>}
              {photoError && <p role='alert' className='break-words text-sm text-red-700'>{photoError}</p>}
            </div>
          </section>

          {submissionError && <p role='alert' className='whitespace-pre-line rounded-md bg-red-50 p-3 text-sm text-red-800'>{submissionError}</p>}
        </div>

        <footer className='flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6'>
          <Button type='button' variant='outline' onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type='submit' disabled={!canSubmit}>{submitting ? 'Saving…' : submitLabel}</Button>
        </footer>
      </form>
    </dialog>
  );
}
