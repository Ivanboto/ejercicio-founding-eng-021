import { RequestRecord, RequestType } from '../shared/types';

export interface DuplicateCandidate {
  requesterId: string;
  type: RequestType | null;
  counterparty: string | null;
}

/**
 * Looks for an open request that seems to be the same one: same requester,
 * same type and same counterparty. It only reports the suspicion. The new
 * request is created anyway and a Legal member decides, because merging two
 * different requests loses one of them.
 *
 * The counterparty is compared ignoring case and spaces. "Acme" and
 * "Acme S.A." do not match: a missed duplicate costs less than a wrong merge.
 */
export function findPossibleDuplicate(
  candidate: DuplicateCandidate,
  openRequests: readonly RequestRecord[],
  counterpartyOf: (requestId: string) => string | null,
): string | null {
  if (!candidate.type || !candidate.counterparty) {
    return null;
  }
  const counterparty = normalize(candidate.counterparty);

  const match = openRequests.find((request) => {
    const existingCounterparty = counterpartyOf(request.id);
    return (
      request.requesterId === candidate.requesterId &&
      request.type === candidate.type &&
      existingCounterparty !== null &&
      normalize(existingCounterparty) === counterparty
    );
  });

  return match ? match.id : null;
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}
