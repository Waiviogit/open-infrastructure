/** Wrapper for sanitized `pageContent` HTML (object page center column). */
export const OBJECT_PAGE_CONTENT_ARTICLE_CLASS =
  'rounded-card border border-border bg-surface p-card-padding';

/**
 * Inner body — mirrors blog post typography and legacy Waivio page tables
 * (logo column + brand link + description row).
 */
export const OBJECT_PAGE_CONTENT_BODY_CLASS = [
  'object-page-content-body',
  'flow-root min-w-0 text-body text-fg leading-body',
  '[&_a]:break-words [&_a]:text-link [&_a]:no-underline hover:[&_a]:underline',
  '[&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-fg-secondary',
  '[&_h1]:mb-2 [&_h1]:mt-6 [&_h1]:text-prose-h1 [&_h1]:font-weight-strong [&_h1]:font-body [&_h1]:text-fg',
  '[&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:text-prose-h2 [&_h2]:font-weight-strong [&_h2]:font-body [&_h2]:text-fg',
  '[&_h3]:mb-1.5 [&_h3]:mt-5 [&_h3]:text-prose-h3 [&_h3]:font-weight-strong [&_h3]:font-body [&_h3]:text-fg',
  '[&_h4]:mb-1 [&_h4]:mt-4 [&_h4]:text-prose-h4 [&_h4]:font-weight-strong [&_h4]:font-body [&_h4]:text-fg',
  '[&_h5]:mb-1 [&_h5]:mt-4 [&_h5]:text-prose-h5 [&_h5]:font-weight-strong [&_h5]:font-body [&_h5]:text-fg',
  '[&_h6]:mb-1 [&_h6]:mt-4 [&_h6]:text-prose-h6 [&_h6]:font-weight-strong [&_h6]:font-body [&_h6]:text-fg',
  '[&_p]:mb-4 [&_p]:leading-body [&_p]:text-fg [&_p]:empty:hidden',
  '[&_strong]:font-weight-strong [&_strong]:text-fg',
  '[&_br]:block [&_br]:content-[""] [&_br]:mt-3',
  '[&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5',
  '[&_li]:mb-1',
  '[&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full',
  '[&_pre]:overflow-x-auto [&_pre]:bg-code-bg [&_pre]:p-3',
].join(' ');
