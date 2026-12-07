/** API key as the owner sees it in a list: never contains the secret. */
export interface ApiKeyView {
  keyId: string;
  /** Masked key, start and end (`opin_sk_<keyId>…<last 4>`), so the owner can tell keys apart. */
  preview: string;
  label: string;
  createdAt: string;
}

export interface ApiKeyListResponse {
  items: ApiKeyView[];
  maxActive: number;
}

/** Returned once, on creation: `key` is the full secret key and is not stored. */
export interface CreatedApiKeyResponse extends ApiKeyView {
  key: string;
}

/** A key that passed verification: its owner account and public id. */
export interface VerifiedApiKey {
  valid: true;
  account: string;
  keyId: string;
}

/** Answer of the internal verify endpoint: the key's owner, or `valid: false`. */
export type VerifiedApiKeyResponse = VerifiedApiKey | { valid: false };
