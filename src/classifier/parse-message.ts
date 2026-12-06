import { BadRequestException } from '@nestjs/common';
import { CHANNEL, Channel, REQUEST_TYPE, RequestType } from '../shared/types';
import { ExtractedFields, IncomingMessage } from './types';

const REQUEST_TYPES: readonly string[] = Object.values(REQUEST_TYPE);
const CHANNELS: readonly string[] = Object.values(CHANNEL);

/**
 * Checks what the intake agent sent before anything is decided with it. A
 * field the agent left out counts as null: it did not find it in the message.
 */
export function parseIncomingMessage(body: unknown): IncomingMessage {
  if (!isRecord(body)) {
    throw new BadRequestException('The body must be an object');
  }

  const { channel, senderEmail, message, attachments, requestId, fields } = body;

  if (typeof channel !== 'string' || !CHANNELS.includes(channel)) {
    throw new BadRequestException(`channel must be one of: ${CHANNELS.join(', ')}`);
  }
  if (typeof senderEmail !== 'string' || senderEmail.trim() === '') {
    throw new BadRequestException('senderEmail is required');
  }
  if (typeof message !== 'string' || message.trim() === '') {
    throw new BadRequestException('message is required');
  }
  if (attachments !== undefined && !isStringArray(attachments)) {
    throw new BadRequestException('attachments must be a list of file names');
  }
  if (requestId !== undefined && requestId !== null && typeof requestId !== 'string') {
    throw new BadRequestException('requestId must be a text or null');
  }
  if (!isRecord(fields)) {
    throw new BadRequestException('fields is required');
  }

  return {
    channel: channel as Channel,
    senderEmail,
    message,
    attachments: attachments ?? [],
    requestId: requestId ?? null,
    fields: parseFields(fields),
  };
}

function parseFields(fields: Record<string, unknown>): ExtractedFields {
  return {
    requestType: requestTypeOrNull(fields.requestType),
    counterparty: stringOrNull(fields, 'counterparty'),
    counterpartyCountry: stringOrNull(fields, 'counterpartyCountry'),
    counterpartyLegalAddress: stringOrNull(fields, 'counterpartyLegalAddress'),
    amountUsd: numberOrNull(fields, 'amountUsd'),
    subject: stringOrNull(fields, 'subject'),
    neededBy: stringOrNull(fields, 'neededBy'),
    counterpartySentOwnTemplate: booleanOrNull(fields, 'counterpartySentOwnTemplate'),
    clauseChangesRequested: booleanOrNull(fields, 'clauseChangesRequested'),
  };
}

function requestTypeOrNull(value: unknown): RequestType | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string' || !REQUEST_TYPES.includes(value)) {
    throw new BadRequestException(`fields.requestType must be one of: ${REQUEST_TYPES.join(', ')}`);
  }
  return value as RequestType;
}

function stringOrNull(fields: Record<string, unknown>, key: string): string | null {
  const value = fields[key];
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new BadRequestException(`fields.${key} must be a text or null`);
  }
  return value.trim() === '' ? null : value;
}

function numberOrNull(fields: Record<string, unknown>, key: string): number | null {
  const value = fields[key];
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadRequestException(`fields.${key} must be a positive number or null`);
  }
  return value;
}

function booleanOrNull(fields: Record<string, unknown>, key: string): boolean | null {
  const value = fields[key];
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'boolean') {
    throw new BadRequestException(`fields.${key} must be true, false or null`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}
