import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import api from '../../lib/utils/apiConfig';
import AssessmentForm from './AssessmentForm';

jest.mock('react-router-dom', () => ({
  useParams: () => ({ cadet_id: 'cadet-1' }),
  useNavigate: () => jest.fn(),
  useLocation: jest.fn(),
}), { virtual: true });
jest.mock('../../lib/utils/apiConfig', () => ({ get: jest.fn(), delete: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  useLocation.mockReturnValue({ pathname: '/cadets/assess/cadet-1', search: '' });
  api.get.mockImplementation(async (url) => ({
    data: {
      success: true,
      data: url === '/cadets/cadet-1'
        ? { name_as_in_indos_cert: 'Cadet One', institute_detail_filled: 1 }
        : { has_essay: true, essay_name: 'essay.pdf' },
    },
  }));
});

it('confirms deletion of a saved essay and unlocks the upload control', async () => {
  api.delete.mockResolvedValue({ data: { success: true } });
  render(<AssessmentForm />);

  fireEvent.click(await screen.findByRole('button', { name: 'Delete essay.pdf' }));
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Close Delete essay document?' }));
  expect(screen.getByText('essay.pdf')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Delete essay.pdf' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete', exact: true }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Upload Essay' })).toBeEnabled());
  expect(api.delete).toHaveBeenCalledWith('/assessments/cadet-1/essay', { params: { expectedName: 'essay.pdf' } });
  expect(screen.queryByText('essay.pdf')).not.toBeInTheDocument();
});

it('shows the saved essay without delete controls in view mode', async () => {
  useLocation.mockReturnValue({ pathname: '/cadets/assess/cadet-1/view', search: '' });
  render(<AssessmentForm />);

  expect(await screen.findByRole('button', { name: 'View essay.pdf' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete essay.pdf' })).not.toBeInTheDocument();
});
