import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bugService } from '../../services/bugService.js'

export const bugKeys = {
  all: ['bugs'],
  lists: () => [...bugKeys.all, 'list'],
  list: (query = {}) => [...bugKeys.lists(), query],
  details: () => [...bugKeys.all, 'detail'],
  detail: (id) => [...bugKeys.details(), id],
}

/**
 * Mutations invalidate every bug query. onSettled, not onSuccess, so a bug
 * that was created before a response error still refreshes the list.
 */
function useBugMutation(mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: bugKeys.all }),
  })
}

export function useBugs(query = {}) {
  const { status, project, search, sort, order } = query
  return useQuery({
    queryKey: bugKeys.list({ status, project, search, sort, order }),
    queryFn: () => bugService.listBugs({ status, project, search, sort, order }),
    staleTime: 15_000,
  })
}

export function useBug(id) {
  return useQuery({
    queryKey: bugKeys.detail(id ?? null),
    queryFn: () => (id ? bugService.getBug(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    staleTime: 15_000,
  })
}

export function useBugCreateMutation() {
  return useBugMutation((input) => bugService.createBug(input))
}

export function useBugUpdateMutation() {
  return useBugMutation(({ id, input }) => bugService.updateBug(id, input))
}

export function useBugStatusMutation() {
  return useBugMutation(({ id, status }) => bugService.setBugStatus(id, status))
}

export function useBugNoteMutation() {
  return useBugMutation(({ id, input }) => bugService.addBugNote(id, input))
}

export function useBugDeleteMutation() {
  return useBugMutation((id) => bugService.deleteBug(id))
}
