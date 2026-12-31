import {
  DEFAULT_TEMPLATE,
  getTemplate,
  isTemplateId,
  sanitizeName,
  type GreetingInput,
  type GreetingTemplateId,
} from './greetings';

export interface ParsedShareState {
  to: string;
  from: string;
  template: GreetingTemplateId;
  /** True when at least one recognized personalization parameter was present. */
  hasPersonalization: boolean;
}

/**
 * Reads personalization safely from a query string. Unknown parameters are
 * ignored, the template is allow-listed, names are sanitized, and repeated
 * parameters resolve deterministically through URLSearchParams.get().
 */
export function parseShareParams(search: string): ParsedShareState {
  const params = new URLSearchParams(search);
  const to = sanitizeName(params.get('to') ?? '');
  const from = sanitizeName(params.get('from') ?? '');
  const templateParam = params.get('template');
  const template = isTemplateId(templateParam) ? templateParam : DEFAULT_TEMPLATE;

  return {
    to,
    from,
    template,
    hasPersonalization: params.has('to') || params.has('from') || params.has('template'),
  };
}

/**
 * Builds a clean, absolute share URL containing only allow-listed, encoded
 * parameters. Existing query strings (such as dev-only test flags) are dropped.
 */
export function buildShareUrl(baseUrl: string, input: Partial<GreetingInput>, hash = 'wishes'): string {
  const url = new URL(baseUrl);
  url.search = '';
  url.hash = '';

  const to = sanitizeName(input.to);
  const from = sanitizeName(input.from);

  if (to) url.searchParams.set('to', to);
  if (from) url.searchParams.set('from', from);
  url.searchParams.set('template', getTemplate(input.template).id);

  if (hash) url.hash = hash.replace(/^#/, '');
  return url.toString();
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Copies text using the async Clipboard API when available, with a legacy
 * execCommand fallback for older browsers and non-secure contexts.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permission denied or document not focused — fall through to the fallback.
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const succeeded = document.execCommand('copy');
    textarea.remove();
    return succeeded;
  } catch {
    return false;
  }
}

export interface NativeSharePayload {
  title: string;
  text: string;
  url: string;
}

export type NativeShareResult = 'shared' | 'cancelled' | 'unsupported' | 'failed';

/** Uses the Web Share API when supported; never throws. */
export async function shareNatively(payload: NativeSharePayload): Promise<NativeShareResult> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }

  try {
    await navigator.share(payload);
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    // Some browsers throw NotAllowedError if the activation expired; callers fall back to copy.
    return 'failed';
  }
}

export function isNativeShareSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}
