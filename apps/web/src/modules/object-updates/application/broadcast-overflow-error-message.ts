import type { Translate } from '@/i18n/types';
import { ipfsUploadLimitMessageKey } from '@/shared/domain';

import type { BroadcastOdlOverflowError } from './broadcast-odl-op-with-overflow';

export function broadcastOverflowErrorMessage(
  error: BroadcastOdlOverflowError,
  t: Translate,
): string {
  if (error === 'unauthorized') {
    return t('object_edit_upload_unauthorized');
  }
  const limitKey = ipfsUploadLimitMessageKey(error);
  if (limitKey) {
    return t(limitKey);
  }
  if (error === 'upload_failed') {
    return t('object_edit_upload_failed');
  }
  return t('object_edit_validation_error');
}
