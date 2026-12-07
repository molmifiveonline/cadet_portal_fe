import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import DriveInstituteSubmission from "./DriveInstituteSubmission";
import SubmittedCadetCv from "../CadetManagement/SubmittedCadetCv";
import { usePermission } from "../../hooks/usePermission";
import api from "../../lib/utils/apiConfig";
import { downloadWorkbook } from "../../lib/utils/downloadWorkbook";
import { downloadCadetCvPdf } from "../../lib/utils/cadetCvPdf";

jest.mock("../../hooks/usePermission", () => ({ usePermission: jest.fn() }));
jest.mock("../../lib/utils/apiConfig", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("../../lib/utils/downloadWorkbook", () => ({ downloadWorkbook: jest.fn() }));
jest.mock("../../lib/utils/cadetCvPdf", () => ({ downloadCadetCvPdf: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const drive = { id: "drive-1", drive_name: "Example Deck 2026", status: "Received" };
const submission = {
  id: "sub-1", original_name: "Institute.xlsx", status: "pending",
  row_count: 1, created_at: "2026-12-01T12:00:00Z",
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

beforeEach(() => {
  jest.clearAllMocks();
  usePermission.mockReturnValue({ hasPermission: true });
});

test("downloads the stored drive upload and confirms the exact file that was previewed", async () => {
  api.get.mockImplementation((url) => url.endsWith("/institute-submission")
    ? Promise.resolve({ data: { data: submission } })
    : Promise.resolve({
      data: {
        submission_id: submission.id, submission, errors: [],
        cadets: [{ rowNumber: 7, sheetName: "Cadets", name_as_in_indos_cert: "Example Cadet" }],
      },
    }));
  api.post.mockResolvedValue({ data: { stats: { success: 1 } } });
  const onImported = jest.fn();
  render(<DriveInstituteSubmission drive={drive} onViewCadets={jest.fn()} onImported={onImported} />);
  fireEvent.click(await screen.findByRole("button", { name: "Download Submitted Excel" }));
  expect(downloadWorkbook).toHaveBeenCalledWith(
    "/recruitment-drives/drive-1/institute-submission/sub-1/download",
    "Institute.xlsx",
  );
  fireEvent.click(screen.getByRole("button", { name: "Preview & Import" }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText("Example Cadet")).toBeVisible();
  fireEvent.click(within(dialog).getByRole("button", { name: "Import Cadets to Drive" }));
  await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1));
  expect(api.post).toHaveBeenCalledWith("/recruitment-drives/drive-1/submit-cadets", { submission_id: "sub-1" });
});

test("shows the latest submitted CV and lets admins preview and download a previous version", async () => {
  const latest = { id: "new", original_name: "Revised CV.xlsx", created_at: "2026-12-01T12:00:00Z" };
  const previous = { id: "old", original_name: "Original CV.xlsx", created_at: "2026-11-30T11:00:00Z" };
  api.get.mockImplementation((url) => {
    if (url.endsWith("/cv-submissions")) return Promise.resolve({ data: { data: [latest, previous] } });
    const value = url.endsWith("/old") ? "Original details" : "Revised details";
    return Promise.resolve({
      data: { data: { sections: [{ title: "Basic Details", fields: [{ label: "Name", value }] }] } },
    });
  });
  render(<SubmittedCadetCv cadet={{ id: "cadet-1", name_as_in_indos_cert: "Example Cadet" }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Preview CV" }));
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByText("Revised details")).toBeVisible();
  fireEvent.change(within(dialog).getByLabelText("CV History"), { target: { value: "old" } });
  expect(await within(dialog).findByText("Original details")).toBeVisible();
  const download = within(dialog).getByRole("button", { name: "Download CV" });
  fireEvent.click(download);
  expect(downloadWorkbook).toHaveBeenLastCalledWith("/cadets/cadet-1/cv-submissions/old/download", "Original CV.xlsx");
  await waitFor(() => expect(download).toBeEnabled());
});

test("downloads the current CV with its photo beside the original CV actions", async () => {
  const latest = { id: "new", original_name: "Submitted CV.xlsx", created_at: "2026-12-01T12:00:00Z" };
  const profile = { name: "Example Cadet", sections: [], photo: "data:image/jpeg;base64,example" };
  api.get.mockImplementation((url) => Promise.resolve({
    data: { data: url.endsWith("/cv-profile") ? profile : [latest] },
  }));
  render(<SubmittedCadetCv cadet={{ id: "cadet-1" }} />);
  expect(await screen.findByRole("button", { name: "Preview CV" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Download CV", exact: true })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Download CV with Photo" }));
  await waitFor(() => expect(downloadCadetCvPdf).toHaveBeenCalledWith(profile));
  expect(api.get).toHaveBeenCalledWith("/cadets/cadet-1/cv-profile");
});
