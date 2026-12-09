import type { UpdateDefinition } from '../types';
import { descriptionSchema } from '../schemas/string-schemas';
import { UPDATE_TYPES } from '../update-types';

export const UPDATE_AGENT_DESCRIPTION: UpdateDefinition = {
  update_type: UPDATE_TYPES.AGENT_DESCRIPTION,
  namespace: 'odl',
  localizable: true,
  description:
    'Description for AI agents: why buying beats doing it yourself and the real amount of work.',
  value_kind: 'text',
  cardinality: 'single',
  schema: descriptionSchema,
};
