import React, { useEffect, useId, useRef, useState } from 'react';
import { UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import api, { resolveUploadUrl } from '../../lib/utils/apiConfig';

const maxPhotoBytes = 5 * 1024 * 1024;

export default function ShortlistCvUploadDialog({ cadet, driveId, onClose, onSubmitted }) {
  const dialogRef = useRef(null);
  const photoInputRef = useRef(null);
  const titleId = useId();
  const [workbook, setWorkbook] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [failedPreview, setFailedPreview] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [submissionError, setSubmissionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const currentPhoto = resolveUploadUrl(cadet.photo_path);
  const preview = photo?.url || currentPhoto;
  const previewFailed = Boolean(photo && failedPreview === photo.url);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const supportedType = file.type
      ? ['image/jpeg', 'image/png'].includes(file.type)
      : /\.(jpe?g|png)$/i.test(file.name);
    if (!supportedType || file.size > maxPhotoBytes || file.size === 0) {
      setPhotoError('Choose a JPG or PNG image up to 5 MB.');
      return;
    }
    setPhoto({ file, url: URL.createObjectURL(file) });
    setPhotoError('');
    setSubmissionError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!workbook || previewFailed || submitting) return;
    setSubmitting(true);
    setSubmissionError('');
    const data = new FormData();
    data.append('file', workbook);
    if (driveId) data.append('drive_id', driveId);
    if (photo) data.append('photo', photo.file);

    let response;
    try {
      response = await api.post(`/cadets/${cadet.id}/cv-template-upload`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (error) {
      const { errors, message } = error.response?.data || {};
      setSubmissionError(Array.isArray(errors) && errors.length ? errors.join('\n') : message || 'Could not submit the CV. Try again.');
      setSubmitting(false);
      return;
    }

    toast.success(response.data?.message || 'CV submitted.');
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
          </div>

          <section className='grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-4 rounded-lg border border-slate-200 p-3 sm:p-4'>
            <div className='flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md bg-slate-100 text-slate-400'>
              {preview && failedPreview !== preview ? (
                <img key={preview} src={preview} alt={photo ? 'Selected cadet photo preview' : 'Current cadet photo'} onError={() => setFailedPreview(preview)} className='h-full w-full object-contain' />
              ) : <UserRound size={28} aria-hidden='true' />}
            </div>
            <div className='min-w-0 space-y-2'>
              <h3 className='text-sm font-medium'>Cadet Photo <span className='font-normal text-slate-500'>(optional)</span></h3>
              <p className='text-xs text-slate-600'>JPG or PNG, up to 5 MB. {currentPhoto && 'The current photo is kept unless you choose a replacement.'}</p>
              <input ref={photoInputRef} type='file' accept='.jpg,.jpeg,.png,image/jpeg,image/png' aria-label='Choose cadet photo' className='hidden' disabled={submitting} onChange={choosePhoto} />
              <div className='flex flex-wrap gap-2'>
                <Button type='button' size='sm' variant='outline' onClick={() => photoInputRef.current.click()} disabled={submitting}>
                  {currentPhoto || photo ? 'Replace Photo' : 'Upload Photo'}
                </Button>
                {photo && (
                  <Button type='button' size='sm' variant='ghost' onClick={() => { setPhoto(null); setPhotoError(''); setSubmissionError(''); }} disabled={submitting}>
                    {currentPhoto ? 'Keep Current Photo' : 'Remove Selection'}
                  </Button>
                )}
              </div>
              {photo && <p className='truncate text-xs text-slate-600' title={photo.file.name}>{photo.file.name}</p>}
              {(photoError || previewFailed) && <p role='alert' className='text-sm text-red-700'>{photoError || 'This photo could not be opened. Choose another image.'}</p>}
            </div>
          </section>

          {submissionError && <p role='alert' className='whitespace-pre-line rounded-md bg-red-50 p-3 text-sm text-red-800'>{submissionError}</p>}
        </div>

        <footer className='flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6'>
          <Button type='button' variant='outline' onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type='submit' disabled={!workbook || previewFailed || submitting}>{submitting ? 'Submitting…' : 'Submit CV & Photo'}</Button>
        </footer>
      </form>
    </dialog>
  );
}
