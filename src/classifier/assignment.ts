import { RequestRecord, ROLE, User, WorkType } from '../shared/types';

/**
 * Picks the Legal member who does that kind of work and has the fewest open
 * requests. With a tie, the first one in the list gets it.
 */
export function pickAssignee(
  workType: WorkType,
  users: readonly User[],
  openRequests: readonly RequestRecord[],
): User | null {
  const candidates = users.filter(
    (user) => user.role === ROLE.LEGAL && user.workType === workType,
  );

  let chosen: User | null = null;
  let chosenLoad = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const load = openRequests.filter((request) => request.assigneeId === candidate.id).length;
    if (load < chosenLoad) {
      chosen = candidate;
      chosenLoad = load;
    }
  }

  return chosen;
}
