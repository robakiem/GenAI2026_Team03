import { closeResponseSchema, transferActionResponseSchema, type TransferRef } from "@babki/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost } from "./client";
import { refreshLedger } from "./refresh";

// EP-15 (US-054): the Coordinator reports a transfer as paid on behalf of the payer.
export function useReportPaid(ledgerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ref: TransferRef) =>
      apiPost(`/api/ledgers/${ledgerId}/transfers/report-paid`, ref, transferActionResponseSchema),
    onSuccess: () => refreshLedger(queryClient, ledgerId),
  });
}

// EP-16 (US-058): the Coordinator confirms a transfer they themselves receive.
export function useConfirm(ledgerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ref: TransferRef) =>
      apiPost(`/api/ledgers/${ledgerId}/transfers/confirm`, ref, transferActionResponseSchema),
    onSuccess: () => refreshLedger(queryClient, ledgerId),
  });
}

// EP-17 (US-063): close the trip.
export function useCloseLedger(ledgerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(`/api/ledgers/${ledgerId}/close`, {}, closeResponseSchema),
    onSuccess: () => refreshLedger(queryClient, ledgerId),
  });
}

// EP-19 / EP-20 (US-054, US-058): the member acts from their own link; only their page is refreshed.
function useLinkAction(token: string, action: "report-paid" | "confirm") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ref: TransferRef) =>
      apiPost(`/api/links/${encodeURIComponent(token)}/${action}`, ref, transferActionResponseSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["link", token] }),
  });
}

export const useReportPaidLink = (token: string) => useLinkAction(token, "report-paid");
export const useConfirmLink = (token: string) => useLinkAction(token, "confirm");
