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
