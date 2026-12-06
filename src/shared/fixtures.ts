import {
  CHANNEL,
  REQUEST_TYPE,
  RequestContent,
  RequestRecord,
  ROLE,
  STAGE,
  User,
  WORK_TYPE,
} from './types';

/** Fictional users. Identity is simulated: there is no login. */
export const USERS: User[] = [
  { id: 'laura', email: 'laura.gomez@empresa.example', name: 'Laura Gómez', area: 'Compras', role: ROLE.EMPLOYEE },
  { id: 'martin', email: 'martin.ruiz@empresa.example', name: 'Martín Ruiz', area: 'Comercial', role: ROLE.EMPLOYEE },
  {
    id: 'ana',
    email: 'ana.perez@empresa.example',
    name: 'Ana Pérez',
    area: 'Legales',
    role: ROLE.LEGAL,
    workType: WORK_TYPE.TEMPLATES,
  },
  {
    id: 'diego',
    email: 'diego.castro@empresa.example',
    name: 'Diego Castro',
    area: 'Legales',
    role: ROLE.LEGAL,
    workType: WORK_TYPE.TEMPLATES,
  },
  {
    id: 'sofia',
    email: 'sofia.diaz@empresa.example',
    name: 'Sofía Díaz',
    area: 'Legales',
    role: ROLE.LEGAL,
    workType: WORK_TYPE.DRAFTING,
  },
  {
    id: 'pedro',
    email: 'pedro.sosa@empresa.example',
    name: 'Pedro Sosa',
    area: 'Legales',
    role: ROLE.LEGAL,
    workType: WORK_TYPE.REVIEW,
  },
];

/** Fictional requests, as the registry stores them: status only. */
export const REQUESTS: RequestRecord[] = [
  {
    id: 'REQ-1001',
    type: REQUEST_TYPE.NDA,
    stage: STAGE.IN_PROGRESS,
    workType: WORK_TYPE.TEMPLATES,
    requesterId: 'laura',
    channel: CHANNEL.MAILBOX,
    assigneeId: 'ana',
    dueDate: '2026-12-14',
    missingInfo: [],
    possibleDuplicateOf: null,
    contentViewerIds: [],
  },
  {
    id: 'REQ-1002',
    type: REQUEST_TYPE.SUPPLIER_CONTRACT,
    stage: STAGE.IN_REVIEW,
    workType: WORK_TYPE.REVIEW,
    requesterId: 'martin',
    channel: CHANNEL.BOT,
    assigneeId: 'pedro',
    dueDate: '2026-12-18',
    missingInfo: [],
    possibleDuplicateOf: null,
    contentViewerIds: ['martin'],
  },
];

/** Fictional content, kept apart from the registry. */
export const CONTENTS: RequestContent[] = [
  {
    requestId: 'REQ-1001',
    fields: {
      requestType: REQUEST_TYPE.NDA,
      counterparty: 'Acme S.A.',
      counterpartyCountry: 'Argentina',
      counterpartyLegalAddress: 'Av. Corrientes 1234, CABA',
      amountUsd: null,
      subject: null,
      neededBy: '2026-12-14',
      counterpartySentOwnTemplate: null,
      clauseChangesRequested: null,
    },
    messages: [
      'Hola, necesito un acuerdo de confidencialidad con Acme, un proveedor nuevo. Arrancamos el lunes.',
    ],
    documents: ['nda-acme-v1.docx'],
  },
  {
    requestId: 'REQ-1002',
    fields: {
      requestType: REQUEST_TYPE.SUPPLIER_CONTRACT,
      counterparty: 'Globex Corp.',
      counterpartyCountry: 'Estados Unidos',
      amountUsd: 30_000,
      counterpartyLegalAddress: null,
      subject: 'Servicios de consultoría',
      neededBy: '2026-12-18',
      counterpartySentOwnTemplate: null,
      clauseChangesRequested: true,
    },
    messages: [
      'Globex nos devolvió el contrato de servicios con cambios en la cláusula de responsabilidad.',
    ],
    documents: ['servicios-globex-v2.docx', 'cambios-globex.pdf'],
  },
];
