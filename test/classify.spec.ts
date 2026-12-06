import { classify } from '../src/classifier/classify';
import { AMOUNT_LIMIT_USD } from '../src/classifier/legal-rules';
import { ExtractedFields, FIELD, OUTCOME, REASON } from '../src/classifier/types';
import { REQUEST_TYPE, WORK_TYPE } from '../src/shared/types';

const NO_ATTACHMENTS: string[] = [];

const emptyFields: ExtractedFields = {
  requestType: null,
  counterparty: null,
  counterpartyCountry: null,
  counterpartyLegalAddress: null,
  amountUsd: null,
  subject: null,
  neededBy: null,
  counterpartySentOwnTemplate: null,
  clauseChangesRequested: null,
};

const completeNda: ExtractedFields = {
  ...emptyFields,
  requestType: REQUEST_TYPE.NDA,
  counterparty: 'Acme S.A.',
  counterpartyCountry: 'Argentina',
  counterpartyLegalAddress: 'Av. Corrientes 1234, CABA',
  neededBy: '2026-12-14',
};

const completeSupplierContract: ExtractedFields = {
  ...emptyFields,
  requestType: REQUEST_TYPE.SUPPLIER_CONTRACT,
  counterparty: 'Initech S.R.L.',
  counterpartyCountry: 'Argentina',
  amountUsd: 12_000,
  subject: 'Servicio de limpieza de oficinas',
  neededBy: '2026-12-20',
};

describe('classify', () => {
  describe('when information is missing', () => {
    it('asks for the request type when the agent could not tell it', () => {
      const result = classify({ ...completeNda, requestType: null }, NO_ATTACHMENTS);

      expect(result).toEqual({
        outcome: OUTCOME.MISSING_INFO,
        missingFields: [FIELD.REQUEST_TYPE],
        reasons: [],
        workType: null,
      });
    });

    it('lists every required field the message did not have', () => {
      const result = classify(
        { ...completeNda, counterpartyLegalAddress: null, neededBy: null },
        NO_ATTACHMENTS,
      );

      expect(result.outcome).toBe(OUTCOME.MISSING_INFO);
      expect(result.missingFields).toEqual([FIELD.COUNTERPARTY_LEGAL_ADDRESS, FIELD.NEEDED_BY]);
    });

    it('requires different fields for each request type', () => {
      const result = classify({ ...completeSupplierContract, amountUsd: null }, NO_ATTACHMENTS);

      expect(result.missingFields).toEqual([FIELD.AMOUNT_USD]);
    });

    it('asks for a field needed to decide instead of treating the request as standard', () => {
      const result = classify({ ...completeNda, counterpartyCountry: null }, NO_ATTACHMENTS);

      expect(result.outcome).toBe(OUTCOME.MISSING_INFO);
      expect(result.missingFields).toEqual([FIELD.COUNTERPARTY_COUNTRY]);
    });

    it('requires the document when the request is a document review', () => {
      const review: ExtractedFields = {
        ...emptyFields,
        requestType: REQUEST_TYPE.DOCUMENT_REVIEW,
        counterparty: 'Globex Corp.',
        neededBy: '2026-12-18',
      };

      expect(classify(review, NO_ATTACHMENTS).missingFields).toEqual([FIELD.ATTACHED_DOCUMENT]);
    });

    it('does not assign a kind of work while information is missing', () => {
      const result = classify({ ...completeNda, neededBy: null }, NO_ATTACHMENTS);

      expect(result.workType).toBeNull();
    });
  });

  describe('when the request is standard', () => {
    it('sends a complete request with an approved template to the templates work', () => {
      expect(classify(completeNda, NO_ATTACHMENTS)).toEqual({
        outcome: OUTCOME.STANDARD,
        missingFields: [],
        reasons: [],
        workType: WORK_TYPE.TEMPLATES,
      });
    });

    it('accepts an amount equal to the limit', () => {
      const result = classify(
        { ...completeSupplierContract, amountUsd: AMOUNT_LIMIT_USD },
        NO_ATTACHMENTS,
      );

      expect(result.outcome).toBe(OUTCOME.STANDARD);
    });

    it('ignores case and spaces in the country', () => {
      const result = classify({ ...completeNda, counterpartyCountry: '  argentina ' }, NO_ATTACHMENTS);

      expect(result.outcome).toBe(OUTCOME.STANDARD);
    });
  });

  describe('when the request is not standard', () => {
    it('sends an amount over the limit to review', () => {
      const result = classify(
        { ...completeSupplierContract, amountUsd: AMOUNT_LIMIT_USD + 1 },
        NO_ATTACHMENTS,
      );

      expect(result).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        reasons: [REASON.AMOUNT_OVER_LIMIT],
        workType: WORK_TYPE.REVIEW,
      });
    });

    it('sends a foreign counterparty to review', () => {
      const result = classify({ ...completeNda, counterpartyCountry: 'Uruguay' }, NO_ATTACHMENTS);

      expect(result).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        reasons: [REASON.FOREIGN_COUNTERPARTY],
        workType: WORK_TYPE.REVIEW,
      });
    });

    it('sends a request where the counterparty sent its own template to review', () => {
      const result = classify({ ...completeNda, counterpartySentOwnTemplate: true }, NO_ATTACHMENTS);

      expect(result).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        reasons: [REASON.COUNTERPARTY_OWN_TEMPLATE],
        workType: WORK_TYPE.REVIEW,
      });
    });

    it('sends a document review to review, because that type has no template', () => {
      const review: ExtractedFields = {
        ...emptyFields,
        requestType: REQUEST_TYPE.DOCUMENT_REVIEW,
        counterparty: 'Globex Corp.',
        neededBy: '2026-12-18',
      };

      expect(classify(review, ['contrato-globex.pdf'])).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        reasons: [REASON.NO_TEMPLATE_FOR_TYPE],
        workType: WORK_TYPE.REVIEW,
      });
    });

    it('sends a request that fits no model to drafting from scratch', () => {
      const other: ExtractedFields = {
        ...emptyFields,
        requestType: REQUEST_TYPE.OTHER,
        counterparty: 'Umbrella S.A.',
        subject: 'Acuerdo de desarrollo conjunto',
        neededBy: '2027-01-15',
      };

      expect(classify(other, NO_ATTACHMENTS)).toMatchObject({
        outcome: OUTCOME.NON_STANDARD,
        reasons: [REASON.DOES_NOT_FIT_A_TEMPLATE],
        workType: WORK_TYPE.DRAFTING,
      });
    });

    it('reports every rule the request breaks', () => {
      const result = classify(
        { ...completeSupplierContract, amountUsd: 80_000, counterpartyCountry: 'Chile' },
        NO_ATTACHMENTS,
      );

      expect(result.reasons).toEqual([REASON.AMOUNT_OVER_LIMIT, REASON.FOREIGN_COUNTERPARTY]);
    });
  });

  describe('when no rule can decide', () => {
    it('leaves requested clause changes to a Legal member who reviews complex cases', () => {
      const result = classify({ ...completeNda, clauseChangesRequested: true }, NO_ATTACHMENTS);

      expect(result).toEqual({
        outcome: OUTCOME.NEEDS_LEGAL_DECISION,
        missingFields: [],
        reasons: [REASON.CLAUSE_CHANGES_REQUESTED],
        workType: WORK_TYPE.REVIEW,
      });
    });

    it('keeps a request non-standard when it also has clause changes', () => {
      const result = classify(
        { ...completeNda, counterpartyCountry: 'Uruguay', clauseChangesRequested: true },
        NO_ATTACHMENTS,
      );

      expect(result.outcome).toBe(OUTCOME.NON_STANDARD);
      expect(result.reasons).toEqual([
        REASON.FOREIGN_COUNTERPARTY,
        REASON.CLAUSE_CHANGES_REQUESTED,
      ]);
    });
  });
});
