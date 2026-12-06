import { OUTCOME, Outcome } from './types';

export interface ReplyDetails {
  requestId: string;
  outcome: Outcome;
  missingLabels: readonly string[];
  assigneeName: string | null;
  dueDate: string | null;
  possibleDuplicateOf: string | null;
}

/**
 * The messages for the requester are fixed templates, not text written by an
 * agent. They name the request by its id and never by the counterparty,
 * because they travel by mail or chat, outside the system.
 */

/** The answer to the message that started a request. */
export function buildReplyText(details: ReplyDetails): string {
  const lines = [`Tu pedido quedó registrado con el número ${details.requestId}.`];

  if (details.outcome === OUTCOME.MISSING_INFO) {
    lines.push('Para poder empezar necesitamos estos datos:');
    lines.push(...missingList(details));
    lines.push('Respondé este mensaje con esa información.');
    return lines.join('\n');
  }

  lines.push(...statusLines(details));
  return lines.join('\n');
}

/** The notice sent when new information changed the status of a request. */
export function buildChangeNoticeText(details: ReplyDetails): string {
  if (details.outcome === OUTCOME.MISSING_INFO) {
    return [
      `Recibimos la información del pedido ${details.requestId}.`,
      'Todavía faltan estos datos:',
      ...missingList(details),
      'Respondé este mensaje con esa información.',
    ].join('\n');
  }

  return [`Tu pedido ${details.requestId} cambió de estado.`, ...statusLines(details)].join('\n');
}

function missingList(details: ReplyDetails): string[] {
  return details.missingLabels.map((label) => `- ${label}`);
}

function statusLines(details: ReplyDetails): string[] {
  const lines: string[] = [];

  if (details.assigneeName) {
    lines.push(`Lo tiene ${details.assigneeName}.`);
  }
  if (details.dueDate) {
    lines.push(`Fecha límite: ${details.dueDate}.`);
  }
  if (details.possibleDuplicateOf) {
    lines.push(
      `Puede ser el mismo pedido que ${details.possibleDuplicateOf}. Legales lo va a confirmar.`,
    );
  } else if (details.outcome === OUTCOME.NEEDS_LEGAL_DECISION) {
    lines.push('Legales lo va a revisar antes de avanzar.');
  }

  return lines;
}
