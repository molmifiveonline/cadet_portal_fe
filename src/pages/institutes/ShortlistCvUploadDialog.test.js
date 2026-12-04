import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import api from '../../lib/utils/apiConfig';
import ShortlistCvUploadDialog from './ShortlistCvUploadDialog';

jest.mock('../../lib/utils/apiConfig', () => ({
  __esModule: true,
  default: { post: jest.fn() },
  resolveUploadUrl: (path) => path && `https://api.example.test${path}`,
}));
jest.mock('sonner', () => ({ toast: { success: jest.fn() } }));

const cadet = { id: 'cadet-1', name_as_in_indos_cert: 'Cadet One', cadet_unique_id: '2026-0001' };
const workbook = new File(['workbook'], 'cv.xlsx');
const photo = new File(['photo'], 'portrait.heic', { type: 'image/heic' });

beforeEach(() => {
  jest.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  URL.createObjectURL = jest.fn(() => 'blob:portrait');
  URL.revokeObjectURL = jest.fn();
  api.post.mockImplementation(async (url) => url === '/cadets/photo-preview'
    ? { data: new Blob(['preview'], { type: 'image/jpeg' }) }
    : { data: { success: true } });
});

test('previews a selected photo and sends it with the Excel CV on submit', async () => {
  const onSubmitted = jest.fn();
  render(<ShortlistCvUploadDialog cadet={cadet} driveId='drive-1' onClose={jest.fn()} onSubmitted={onSubmitted} />);

  expect(screen.getByRole('button', { name: 'Upload Photo' })).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Choose cadet photo'), { target: { files: [photo] } });
  expect(await screen.findByRole('img', { name: 'Selected cadet photo preview' })).toHaveAttribute('src', 'blob:portrait');
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post.mock.calls[0][0]).toBe('/cadets/photo-preview');

  fireEvent.change(screen.getByLabelText('Completed Excel CV'), { target: { files: [workbook] } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit CV & Photo' }));

  await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
  const [, [url, formData]] = api.post.mock.calls;
  expect(url).toBe('/cadets/cadet-1/cv-template-upload');
  expect(formData.get('file')).toBe(workbook);
  expect(formData.get('photo')).toBe(photo);
  expect(formData.get('drive_id')).toBe('drive-1');
});

test('shows the current photo and submits the CV alone when the replacement is cleared', async () => {
  const onSubmitted = jest.fn();
  render(<ShortlistCvUploadDialog cadet={{ ...cadet, photo_path: '/uploads/current.jpg' }} onClose={jest.fn()} onSubmitted={onSubmitted} />);

  expect(screen.getByRole('button', { name: 'Replace Photo' })).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Choose cadet photo'), { target: { files: [photo] } });
  await screen.findByRole('img', { name: 'Selected cadet photo preview' });
  fireEvent.click(screen.getByRole('button', { name: 'Keep Current Photo' }));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:portrait');
  expect(screen.getByRole('img', { name: 'Current cadet photo' })).toHaveAttribute('src', 'https://api.example.test/uploads/current.jpg');

  fireEvent.change(screen.getByLabelText('Completed Excel CV'), { target: { files: [workbook] } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit CV', exact: true }));

  await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
  expect(api.post.mock.calls[1][1].has('photo')).toBe(false);
});

test('submits only the replacement photo when no CV is selected', async () => {
  const onSubmitted = jest.fn();
  render(<ShortlistCvUploadDialog cadet={{ ...cadet, photo_path: '/uploads/current.jpg' }} onClose={jest.fn()} onSubmitted={onSubmitted} />);
  expect(screen.getByRole('button', { name: 'Submit', exact: true })).toBeDisabled();

  fireEvent.change(screen.getByLabelText('Choose cadet photo'), { target: { files: [photo] } });
  fireEvent.click(await screen.findByRole('button', { name: 'Save Photo' }));

  await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
  const [, [url, formData]] = api.post.mock.calls;
  expect(url).toBe('/cadets/cadet-1/cv-template-upload');
  expect(formData.get('photo')).toBe(photo);
  expect(formData.has('file')).toBe(false);
});

test('reports the exact photo limit before uploading a large file', () => {
  render(<ShortlistCvUploadDialog cadet={cadet} onClose={jest.fn()} onSubmitted={jest.fn()} />);
  const largePhoto = new File([new Uint8Array(3 * 1024 * 1024)], 'portrait.webp', { type: 'image/webp' });
  fireEvent.change(screen.getByLabelText('Choose cadet photo'), { target: { files: [largePhoto] } });
  expect(screen.getByRole('alert')).toHaveTextContent('portrait.webp is 3.00 MB and exceeds the 2 MB photo limit');
  expect(api.post).not.toHaveBeenCalled();
});
