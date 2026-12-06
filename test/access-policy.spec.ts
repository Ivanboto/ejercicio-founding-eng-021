import { decideAccess } from '../src/permissions/access-policy';
import {
  CHANNEL,
  REQUEST_TYPE,
  RequestRecord,
  ROLE,
  STAGE,
  User,
  WORK_TYPE,
} from '../src/shared/types';

const requester: User = { id: 'laura', email: 'laura@empresa.example', name: 'Laura', area: 'Compras', role: ROLE.EMPLOYEE };
const assignee: User = { id: 'ana', email: 'ana@empresa.example', name: 'Ana', area: 'Legales', role: ROLE.LEGAL };
const otherLegal: User = { id: 'pedro', email: 'pedro@empresa.example', name: 'Pedro', area: 'Legales', role: ROLE.LEGAL };
const unrelated: User = { id: 'martin', email: 'martin@empresa.example', name: 'Martín', area: 'Comercial', role: ROLE.EMPLOYEE };

const request: RequestRecord = {
  id: 'REQ-1',
  type: REQUEST_TYPE.NDA,
  stage: STAGE.IN_PROGRESS,
  workType: WORK_TYPE.TEMPLATES,
  requesterId: requester.id,
  channel: CHANNEL.MAILBOX,
  assigneeId: assignee.id,
  dueDate: '2026-12-14',
  missingInfo: [],
  possibleDuplicateOf: null,
  contentViewerIds: [],
};

describe('decideAccess', () => {
  it('lets the requester see the status but not the content', () => {
    expect(decideAccess(requester, request)).toEqual({ status: true, content: false });
  });

  it('lets the assigned Legal member see the status and the content', () => {
    expect(decideAccess(assignee, request)).toEqual({ status: true, content: true });
  });

  it('lets another Legal member see the status but not the content', () => {
    expect(decideAccess(otherLegal, request)).toEqual({ status: true, content: false });
  });

  it('gives an unrelated employee no access at all', () => {
    expect(decideAccess(unrelated, request)).toEqual({ status: false, content: false });
  });

  it('lets a requester see the content only with an explicit grant', () => {
    const withGrant = { ...request, contentViewerIds: [requester.id] };

    expect(decideAccess(requester, withGrant)).toEqual({ status: true, content: true });
  });
});
