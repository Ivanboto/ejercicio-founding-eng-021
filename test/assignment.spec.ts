import { pickAssignee } from '../src/classifier/assignment';
import {
  CHANNEL,
  REQUEST_TYPE,
  RequestRecord,
  ROLE,
  STAGE,
  User,
  WORK_TYPE,
} from '../src/shared/types';

const legalMember = (id: string, workType: User['workType']): User => ({
  id,
  email: `${id}@empresa.example`,
  name: id,
  area: 'Legales',
  role: ROLE.LEGAL,
  workType,
});

const ana = legalMember('ana', WORK_TYPE.TEMPLATES);
const diego = legalMember('diego', WORK_TYPE.TEMPLATES);
const pedro = legalMember('pedro', WORK_TYPE.REVIEW);
const laura: User = {
  id: 'laura',
  email: 'laura@empresa.example',
  name: 'Laura',
  area: 'Compras',
  role: ROLE.EMPLOYEE,
};

const users = [laura, ana, diego, pedro];

const openRequestOf = (assigneeId: string): RequestRecord => ({
  id: `REQ-${assigneeId}`,
  type: REQUEST_TYPE.NDA,
  stage: STAGE.IN_PROGRESS,
  workType: WORK_TYPE.TEMPLATES,
  requesterId: 'laura',
  channel: CHANNEL.MAILBOX,
  assigneeId,
  dueDate: '2026-12-14',
  missingInfo: [],
  possibleDuplicateOf: null,
  contentViewerIds: [],
});

describe('pickAssignee', () => {
  it('picks a Legal member who does that kind of work', () => {
    expect(pickAssignee(WORK_TYPE.REVIEW, users, [])).toBe(pedro);
  });

  it('picks the one with the fewest open requests', () => {
    expect(pickAssignee(WORK_TYPE.TEMPLATES, users, [openRequestOf('ana')])).toBe(diego);
  });

  it('picks the first one when they have the same number of open requests', () => {
    expect(pickAssignee(WORK_TYPE.TEMPLATES, users, [])).toBe(ana);
  });

  it('returns nobody when no Legal member does that kind of work', () => {
    expect(pickAssignee(WORK_TYPE.DRAFTING, users, [])).toBeNull();
  });
});
