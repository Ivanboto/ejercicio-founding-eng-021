import { FIELD, Field } from './types';

/** How each field is named to the requester when it is missing. */
export const FIELD_LABEL: Record<Field, string> = {
  [FIELD.REQUEST_TYPE]: 'Tipo de pedido',
  [FIELD.COUNTERPARTY]: 'Nombre de la contraparte',
  [FIELD.COUNTERPARTY_COUNTRY]: 'País de la contraparte',
  [FIELD.COUNTERPARTY_LEGAL_ADDRESS]: 'Domicilio legal de la contraparte',
  [FIELD.AMOUNT_USD]: 'Monto del contrato en dólares',
  [FIELD.SUBJECT]: 'Objeto del contrato',
  [FIELD.NEEDED_BY]: 'Fecha en que se necesita',
  [FIELD.ATTACHED_DOCUMENT]: 'Documento a revisar',
};
