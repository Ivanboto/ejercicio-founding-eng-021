import { Stage } from '../shared/types';

export interface Access {
  status: boolean;
  content: boolean;
}

/** The only fields the status endpoint returns. */
export interface RequestStatusView {
  id: string;
  stage: Stage;
  assignee: string;
  dueDate: string | null;
  missingInfo: string[];
}
