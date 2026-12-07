import {
  buildOdlBatchFileFromOp,
  buildOdlBatchImportOp,
  exceedsHiveCustomJsonLimit,
  type CustomJsonOp,
} from '@opden-data-layer/hive-broadcast';

import { getWalletFacade } from '@/modules/auth';
import type { IpfsUploadLimitError } from '@/shared/domain';
import { uploadOdlToIpfs } from '@/modules/object-create/infrastructure/actions/upload-odl-to-ipfs.action';
import {
  awaitBatchImportByTrx,
  awaitTrxConfirmation,
} from '@/modules/notifications';

export type BroadcastOdlOverflowError =
  | 'unauthorized'
  | 'upload_failed'
  | 'broadcast_failed'
  | IpfsUploadLimitError;

export type BroadcastOdlOpWithOverflowInput = {
  op: CustomJsonOp;
  account: string;
  odlCustomJsonId: string;
  objectId: string;
};

export type BroadcastOdlOpWithOverflowResult =
  | { success: true; transactionId: string; usedIpfsBatch: boolean }
  | { success: false; error: BroadcastOdlOverflowError };

function overflowUploadError(code: string): BroadcastOdlOverflowError {
  if (code === 'unauthorized' || code === 'rate_limited' || code === 'upload_quota_exceeded') {
    return code;
  }
  return 'upload_failed';
}

export async function broadcastOdlOpWithOverflow(
  input: BroadcastOdlOpWithOverflowInput,
): Promise<BroadcastOdlOpWithOverflowResult> {
  let opToBroadcast = input.op;
  let usedIpfsBatch = false;

  if (exceedsHiveCustomJsonLimit(input.op.json)) {
    const upload = await uploadOdlToIpfs(
      buildOdlBatchFileFromOp(input.op),
      input.objectId,
    );
    if ('error' in upload) {
      return {
        success: false,
        error: overflowUploadError(upload.error),
      };
    }
    opToBroadcast = buildOdlBatchImportOp({
      id: input.odlCustomJsonId,
      account: input.account,
      cid: upload.cid,
    });
    usedIpfsBatch = true;
  }

  try {
    const { transactionId } = await getWalletFacade().broadcast({
      operations: [opToBroadcast],
    });
    await awaitTrxConfirmation(transactionId);
    if (usedIpfsBatch) {
      await awaitBatchImportByTrx(transactionId);
    }
    return { success: true, transactionId, usedIpfsBatch };
  } catch {
    return { success: false, error: 'broadcast_failed' };
  }
}
