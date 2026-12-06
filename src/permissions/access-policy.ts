import { RequestRecord, ROLE, User } from '../shared/types';
import { Access } from './types';

export const NO_ACCESS: Access = { status: false, content: false };

/**
 * Decides what a user can see of a request. This is the single place where
 * that decision is made: the endpoint, the Legal board and any agent get the
 * answer from here instead of deciding on their own.
 *
 * Seeing the status and seeing the content are separate permissions. Having
 * made the request gives access to its status, not to the contract.
 */
export function decideAccess(user: User, request: RequestRecord): Access {
  const isAssignee = request.assigneeId === user.id;
  const hasContentGrant = request.contentViewerIds.includes(user.id);
  const isRequester = request.requesterId === user.id;
  const isLegal = user.role === ROLE.LEGAL;

  const content = isAssignee || hasContentGrant;
  const status = content || isRequester || isLegal;

  return { status, content };
}
