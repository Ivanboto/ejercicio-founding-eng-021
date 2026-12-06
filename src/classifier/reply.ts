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
 * Writes the answer for the requester. It names the request by its id and
 * never by the counterparty, because it travels by mail or chat, outside
 * the system.
 */
export function buildReplyText(details: ReplyDetails): string {
  const lines = [`Tu pedido quedó registrado con el número ${details.requestId}.`];

  if (details.outcome === OUTCOME.MISSING_INFO) {
    lines.push('Para poder empezar necesitamos estos datos:');
    lines.push(...details.missingLabels.map((label) => `- ${label}`));
    lines.push('Respondé este mensaje con esa información.');
    return lines.join('\n');
  }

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

  return lines.join('\n');
}
