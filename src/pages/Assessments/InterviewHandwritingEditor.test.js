import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import api from '../../lib/utils/apiConfig';
import InterviewHandwritingEditor from './InterviewHandwritingEditor';
import { createInterviewNotesPdf } from './interviewNotesPdf';

jest.mock('../../lib/utils/apiConfig', () => ({ post: jest.fn() }));
jest.mock('./interviewNotesPdf', () => ({ createInterviewNotesPdf: jest.fn() }));

const inkSnapshot = 'data:image/png;base64,ink-snapshot';
const originalFetch = global.fetch;

function openEditor() {
  const context = {
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    stroke: jest.fn(),
  };
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(inkSnapshot);
  const onSaved = jest.fn();
  render(<InterviewHandwritingEditor cadetId='cadet-1' onClose={jest.fn()} onSaved={onSaved} />);
  const form = screen.getByRole('img', { name: /TRG 203/ });
  const canvas = screen.getByLabelText('Interview notes handwriting area');
  jest.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 620, height: 877 });
  fireEvent.load(form);
  return { canvas, context, form, onSaved };
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  global.fetch = originalFetch;
});

function makeStroke(canvas, pointerType) {
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
    const event = new MouseEvent(type, { bubbles: true, clientX: 80, clientY: 120 });
    Object.defineProperties(event, {
      pointerId: { value: 1 },
      pointerType: { value: pointerType },
      isPrimary: { value: true },
    });
    fireEvent(canvas, event);
  }
}

it('starts with only TRG 203 and lets the interviewer add or delete a blank page', () => {
  const { form } = openEditor();
  expect(form).toBeVisible();
  expect(screen.getByText(/TRG 203 · Page 1 of 1/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add Blank Page' }));
  expect(form).not.toBeVisible();
  expect(screen.getByText(/Blank Page · Page 2 of 2/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Delete Page', exact: true }));
  const confirmation = screen.getByRole('heading', { name: 'Delete Page?' }).parentElement;
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Delete Page', exact: true }));
  expect(form).toBeVisible();
  expect(screen.getByText(/TRG 203 · Page 1 of 1/)).toBeInTheDocument();
});

it('erases only handwriting and saves the form and an optional blank page as a PDF', async () => {
  const { canvas, context, form, onSaved } = openEditor();
  makeStroke(canvas, 'pen');
  expect(context.globalCompositeOperation).toBe('source-over');
  fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
  makeStroke(canvas, 'touch');
  expect(context.globalCompositeOperation).toBe('destination-out');
  expect(form).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Add Blank Page' }));
  const templateBytes = new Uint8Array([1, 2, 3]).buffer;
  global.fetch = jest.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => templateBytes });
  createInterviewNotesPdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
  api.post.mockResolvedValue({ data: { data: { id: 'saved-pdf' } } });
  fireEvent.click(screen.getByRole('button', { name: 'Save PDF' }));

  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 'saved-pdf' }));
  expect(createInterviewNotesPdf).toHaveBeenCalledWith(templateBytes, [inkSnapshot, null]);
  const [path, payload] = api.post.mock.calls[0];
  expect(path).toBe('/interviews/cadet-1/handwritten-sheet');
  expect(payload.get('handwritten_sheet').type).toBe('application/pdf');
});
