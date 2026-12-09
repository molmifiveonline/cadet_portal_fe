import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Allocations from "./index";
import api from "../../lib/utils/apiConfig";
import { usePermission } from "../../hooks/usePermission";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), {
  virtual: true,
});
jest.mock("../../hooks/usePermission", () => ({ usePermission: jest.fn() }));
jest.mock("../../lib/utils/apiConfig", () => ({
  get: jest.fn(),
  delete: jest.fn(),
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

let cycles;
beforeEach(() => {
  jest.clearAllMocks();
  usePermission.mockReturnValue({ hasPermission: true });
  cycles = [
    {
      id: "drive-1",
      allocation_number: "CTV-2026-001",
      allocation_year: 2026,
      department: "Deck",
      rank_list_status: "Draft",
      candidate_count: 2,
      allocated_count: 1,
    },
  ];
  api.get.mockImplementation(async (_path, { params }) => {
    const enabled = cycles.filter((cycle) => !cycle.deleted_at);
    const matching = cycles.filter((cycle) => cycle.allocation_number.includes(params.search));
    const start = (params.page - 1) * params.limit;
    return { data: {
      data: matching.slice(start, start + params.limit),
      page: params.page,
      limit: params.limit,
      total: matching.length,
      summary: {
        candidates: enabled.reduce((count, cycle) => count + cycle.candidate_count, 0),
        allocated: enabled.reduce((count, cycle) => count + cycle.allocated_count, 0),
        finalizedLists: 0,
        enabledCount: enabled.length,
      },
    } };
  });
});

it("loads 12 cycles at a time, shows the full totals and restarts paging on search", async () => {
  cycles = Array.from({ length: 14 }, (_, index) => ({
    ...cycles[0], id: `cycle-${index}`, allocation_number: `CTV-${100 + index}`,
  }));
  render(<Allocations />);
  expect(await screen.findByRole("status")).toHaveTextContent("Showing 12 of 14 allocation cycles");
  expect(screen.getByText("Total Cadets").parentElement).toHaveTextContent("28");
  expect(screen.queryByText("CTV-113")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Load More Allocations" }));
  expect(await screen.findByText("CTV-113")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Showing 14 of 14 allocation cycles");
  expect(screen.queryByRole("button", { name: "Load More Allocations" })).not.toBeInTheDocument();

  fireEvent.change(screen.getByRole("textbox", { name: "Search allocation cycles" }), { target: { value: "CTV-113" } });
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 1 allocation cycle"));
  expect(api.get).toHaveBeenLastCalledWith("/allocations", expect.objectContaining({
    params: expect.objectContaining({ page: 1, limit: 12, search: "CTV-113" }),
  }));
  expect(screen.getByText("Total Cadets").parentElement).toHaveTextContent("28");
  expect(screen.queryByText("CTV-100")).not.toBeInTheDocument();
});

it("keeps disabled history visible and excludes its cadets from active totals", async () => {
  Object.assign(cycles[0], {
    deleted_at: "2026-10-01T04:30:00.000Z",
    deleted_by_name: "Test Admin",
    delete_reason: "Replacement drive",
  });
  render(<Allocations />);
  const history = await screen.findByRole("button", { name: "View History" });
  const card = history.closest("article");
  expect(card).toHaveClass("grayscale");
  expect(within(card).getByText("CTV-2026-001")).toBeInTheDocument();
  expect(within(card).getByText("2 cadets")).toBeInTheDocument();
  expect(within(card).getByText("Reason: Replacement drive")).toBeInTheDocument();
  expect(within(card).getByText(/10:00:00.*IST/)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Disable|Restore/, exact: true }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("Total Cadets").parentElement).toHaveTextContent("0");
  fireEvent.click(history);
  expect(mockNavigate).toHaveBeenCalledWith("/allocations/drive-1");
});

it.each([true, false])(
  "keeps disable actions off allocation cards with edit permission %s",
  async (hasPermission) => {
    usePermission.mockReturnValue({ hasPermission });
    render(<Allocations />);
    const open = await screen.findByRole("button", { name: "Open Allocation" });
    expect(screen.queryByRole("button", { name: /Disable/ })).not.toBeInTheDocument();
    fireEvent.click(open);
    expect(mockNavigate).toHaveBeenCalledWith("/allocations/drive-1");
    expect(api.delete).not.toHaveBeenCalled();
  },
);
