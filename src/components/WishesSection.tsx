import { AnimatePresence, motion } from 'framer-motion';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import {
  createGreeting,
  DEFAULT_TEMPLATE,
  GREETING_TEMPLATES,
  getTemplate,
  NAME_MAX_LENGTH,
  sanitizeName,
  type GreetingTemplateId,
} from '../lib/greetings';
import { cn } from '../lib/cn';
import {
  buildShareUrl,
  buildWhatsAppUrl,
  copyToClipboard,
  isNativeShareSupported,
  parseShareParams,
  shareNatively,
  type ParsedShareState,
} from '../lib/share';
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  HeartIcon,
  LinkIcon,
  ShareIcon,
  SparkleIcon,
  SparklesIcon,
  UserIcon,
  WhatsAppIcon,
} from './Icons';
import { SectionHeading } from './SectionHeading';

interface WishesSectionProps {
  reducedMotion: boolean;
  onNotify: (message: string) => void;
  onGenerated: (origin: { x: number; y: number }) => void;
}

type CopiedField = 'greeting' | 'link' | null;

function fallbackShareState(): ParsedShareState {
  return { to: '', from: '', template: DEFAULT_TEMPLATE, hasPersonalization: false };
}

export function WishesSection({ reducedMotion, onNotify, onGenerated }: WishesSectionProps) {
  const initialRef = useRef<ParsedShareState | null>(null);
  if (initialRef.current === null) {
    initialRef.current =
      typeof window === 'undefined' ? fallbackShareState() : parseShareParams(window.location.search);
  }
  const initial = initialRef.current;

  const [to, setTo] = useState(initial.to);
  const [from, setFrom] = useState(initial.from);
  const [templateId, setTemplateId] = useState<GreetingTemplateId>(initial.template);
  const [generated, setGenerated] = useState(Boolean(initial.to));
  const [copiedField, setCopiedField] = useState<CopiedField>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const baseHref = useMemo(
    () =>
      typeof window === 'undefined'
        ? 'https://new-year2k27.vercel.app/'
        : `${window.location.origin}${window.location.pathname}`,
    [],
  );

  const greeting = useMemo(
    () => createGreeting({ to, from, template: templateId }),
    [to, from, templateId],
  );
  const template = getTemplate(templateId);
  const shareUrl = useMemo(
    () => buildShareUrl(baseHref, { to, from, template: templateId }),
    [baseHref, to, from, templateId],
  );
  const whatsAppShareUrl = useMemo(
    () => buildShareUrl(new URL('/api/wish', baseHref).toString(), { to, from, template: templateId }, ''),
    [baseHref, to, from, templateId],
  );
  const shareMessage = `${greeting.shareText}\n\n${shareUrl}`;
  const nativeShareSupported = useMemo(() => isNativeShareSupported(), []);
  const arrivedPersonalized = initial.hasPersonalization && Boolean(initial.to) && generated;
  const arrivedFromLink = initial.hasPersonalization && Boolean(initial.to || initial.from);

  const nameLength = Array.from(greeting.displayTo).length;
  const nameSizeClass = nameLength > 26 ? 'is-xlong' : nameLength > 16 ? 'is-long' : '';

  const cardStyle = {
    '--tpl-primary': template.palette.primary,
    '--tpl-secondary': template.palette.secondary,
    '--tpl-accent': template.palette.accent,
    '--tpl-surface': template.palette.surface,
    '--tpl-glow': template.palette.glow,
  } as CSSProperties;

  // Explicit viewport scrolling is more reliable than scrollIntoView() here,
  // because overflow-x: clip on the app shell confuses ancestor detection in
  // some engines. Leave room for the fixed header.
  const scrollToPreview = () => {
    const target = previewRef.current;
    if (!target) return;
    // Leave a little air below the fixed header so the "Your card" label and
    // arrival notice are never tucked underneath it.
    const headerOffset = window.matchMedia('(min-width: 1024px)').matches ? 110 : 100;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
    window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  // Shared links should open on the card, even if the hash was stripped.
  useEffect(() => {
    const openedFromShare = initial.hasPersonalization || window.location.hash === '#wishes';
    if (!openedFromShare) return;

    const timer = window.setTimeout(scrollToPreview, 460);

    return () => window.clearTimeout(timer);
    // Only run on mount; `initial` and reducedMotion are captured intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    },
    [],
  );

  const flashCopied = (field: Exclude<CopiedField, null>) => {
    setCopiedField(field);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setCopiedField(null), 2300);
  };

  const handleToChange = (value: string) => {
    setTo(value);
    setGenerated(false);
  };

  const handleFromChange = (value: string) => {
    setFrom(value);
    setGenerated(false);
  };

  const handleTemplateChange = (next: GreetingTemplateId) => {
    setTemplateId(next);
    setGenerated(false);
  };

  const handleGenerate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = createGreeting({ to, from, template: templateId });
    setTo(clean.to);
    setFrom(clean.from);
    setGenerated(true);

    try {
      window.history.replaceState(window.history.state, '', shareUrl);
    } catch {
      // History can be unavailable in sandboxed frames; sharing still works.
    }

    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const rect = (submitter ?? event.currentTarget).getBoundingClientRect();
    onGenerated({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    onNotify('Your card is ready — seal it with a share ✨');

    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(scrollToPreview, 130);
    }
  };

  const handleCopyGreeting = async () => {
    const copied = await copyToClipboard(greeting.shareText);
    if (copied) {
      flashCopied('greeting');
      onNotify('Greeting copied — go make someone smile.');
    } else {
      onNotify('Clipboard access is blocked here. Select the card text to copy it manually.');
    }
  };

  const handleCopyLink = async () => {
    const copied = await copyToClipboard(shareUrl);
    if (copied) {
      flashCopied('link');
      onNotify('Shareable link copied.');
    } else {
      onNotify('Clipboard access is blocked here. Copy the link shown under the buttons.');
    }
  };

  const handleWhatsApp = () => {
    window.open(buildWhatsAppUrl(whatsAppShareUrl), '_blank', 'noopener,noreferrer');
    onNotify('Opening WhatsApp with your wish…');
  };

  const handleNativeShare = async () => {
    const result = await shareNatively({
      title: `A New Year wish for ${greeting.displayTo}`,
      text: greeting.shareText,
      url: shareUrl,
    });

    if (result === 'shared') {
      onNotify('Shared — that wish is on its way ✨');
      return;
    }
    if (result === 'cancelled') return;

    const copied = await copyToClipboard(shareMessage);
    if (copied) {
      flashCopied('link');
      onNotify('Device sharing isn’t available here — greeting and link copied instead.');
    } else {
      onNotify('Sharing isn’t available in this browser.');
    }
  };

  return (
    <section id="wishes" className="section wishes-section" aria-labelledby="wishes-title">
      <div className="section-inner">
        <SectionHeading
          id="wishes-title"
          align="center"
          eyebrow="Personal wishes"
          title={
            <>
              Send a little <em>light.</em>
            </>
          }
          copy="Pick a mood, add a name, and turn a few kind words into a keepsake they can open all year. Copy it, message it, or share a link that carries the wish with it."
        />

        <div className="wishes-grid">
          <motion.form
            className="wish-studio glass-deep"
            data-no-firework
            onSubmit={handleGenerate}
            noValidate
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="studio-head">
              <span className="studio-head__icon" aria-hidden="true">
                <SparklesIcon className="size-5" />
              </span>
              <div>
                <p className="console__kicker">Wish studio</p>
                <h3 className="studio-head__title">Write it in starlight</h3>
              </div>
            </div>

            <fieldset className="wish-fieldset">
              <legend className="control-label">Choose a mood</legend>
              <div className="template-grid">
                {GREETING_TEMPLATES.map((item) => {
                  const active = item.id === templateId;
                  const optionStyle = {
                    '--tpl-option': item.palette.primary,
                    '--tpl-option-glow': item.palette.glow,
                  } as CSSProperties;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cn('template-option', active && 'is-selected')}
                      style={optionStyle}
                      aria-pressed={active}
                      onClick={() => handleTemplateChange(item.id)}
                    >
                      <span className="template-option__glyph" aria-hidden="true">
                        {item.glyph}
                      </span>
                      <span className="template-option__copy">
                        <span className="template-option__name">{item.name}</span>
                        <span className="template-option__tag">{item.tagline}</span>
                      </span>
                      <span className="template-option__check" aria-hidden="true">
                        {active ? <CheckIcon className="size-3.5" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="wish-fields">
              <div className="wish-field">
                <label htmlFor="wish-to" className="wish-label">
                  To <span>recipient</span>
                </label>
                <div className="wish-input-wrap">
                  <UserIcon className="size-[18px]" aria-hidden="true" />
                  <input
                    id="wish-to"
                    name="to"
                    type="text"
                    className="wish-input"
                    value={to}
                    onChange={(event) => handleToChange(event.target.value)}
                    onBlur={() => setTo(sanitizeName(to))}
                    placeholder="e.g. Ayesha"
                    maxLength={48}
                    autoComplete="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    enterKeyHint="next"
                    aria-describedby="wish-to-help"
                  />
                </div>
                <p id="wish-to-help" className="wish-help">
                  Up to {NAME_MAX_LENGTH} characters. Leave blank and we&rsquo;ll address it to
                  &ldquo;Friend&rdquo;.
                </p>
              </div>

              <div className="wish-field">
                <label htmlFor="wish-from" className="wish-label">
                  From <span>optional</span>
                </label>
                <div className="wish-input-wrap">
                  <HeartIcon className="size-[18px]" aria-hidden="true" />
                  <input
                    id="wish-from"
                    name="from"
                    type="text"
                    className="wish-input"
                    value={from}
                    onChange={(event) => handleFromChange(event.target.value)}
                    onBlur={() => setFrom(sanitizeName(from))}
                    placeholder="e.g. Rafiq"
                    maxLength={48}
                    autoComplete="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    enterKeyHint="done"
                    aria-describedby="wish-from-help"
                  />
                </div>
                <p id="wish-from-help" className="wish-help">
                  Add your name to sign the card.
                </p>
              </div>
            </div>

            <div className="studio-footer">
              <p className="studio-note">
                <SparkleIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Live preview updates as you type. Only the name, sender and style travel in a shared link.</span>
              </p>

              <motion.button
                type="submit"
                className="btn-primary btn-lg wish-generate"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.975 }}
                transition={{ duration: 0.2 }}
              >
                <SparklesIcon className="size-[18px]" />
                <span>{generated ? 'Regenerate my card' : 'Generate my card'}</span>
                <ArrowRightIcon className="size-4" />
              </motion.button>
            </div>
          </motion.form>

          <motion.div
            ref={previewRef}
            className="wish-preview-col"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.75, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="preview-head">
              <div className="preview-head__left">
                <span className="preview-head__label">Your card</span>
                <span
                  className={cn('preview-chip', generated && 'is-ready')}
                  role="status"
                  aria-live="polite"
                >
                  <span className="preview-chip__dot" aria-hidden="true" />
                  {generated ? 'Ready to share' : 'Live preview'}
                </span>
              </div>
              <span className="preview-head__hint">
                {generated ? 'Sealed with a little sparkle.' : 'Changes appear as you type.'}
              </span>
            </div>

            {arrivedFromLink ? (
              <p className="wish-arrival">
                <SparkleIcon className="size-3.5" aria-hidden="true" />
                {arrivedPersonalized
                  ? 'A wish was sent your way — make it yours.'
                  : 'Your personalised card is ready to finish.'}
              </p>
            ) : null}

            <div className={cn('wish-card-frame', generated && 'is-sealed')} style={cardStyle}>
              <article
                className="wish-card"
                aria-label={`New Year 2027 greeting card for ${greeting.displayTo}`}
              >
                <div className="wish-card__aurora" aria-hidden="true" />
                <SparkleIcon className="wish-card__star wish-card__star--one" aria-hidden="true" />
                <SparkleIcon className="wish-card__star wish-card__star--two" aria-hidden="true" />
                <SparkleIcon className="wish-card__star wish-card__star--three" aria-hidden="true" />

                <header className="wish-card__top">
                  <span className="wish-card__kicker">A New Year wish for</span>
                  <span className="wish-card__edition">Edition 2027</span>
                </header>

                <div className="wish-card__recipient">
                  <span className="wish-card__dear">Dear</span>
                  <h3 className={cn('wish-card__name', nameSizeClass)}>{greeting.displayTo}</h3>
                </div>

                <div className="wish-card__rule" aria-hidden="true">
                  <span />
                  <SparkleIcon className="size-3.5" />
                  <span />
                </div>

                <p className="wish-card__body">{greeting.body}</p>

                <p className="wish-card__cheer">
                  Happy New Year <span>2027</span>
                </p>

                <footer className="wish-card__footer">
                  <div className="wish-card__signoff">
                    <span className="wish-card__closing">{greeting.closing}</span>
                    {greeting.signature ? (
                      <span className="wish-card__signature">{greeting.signature}</span>
                    ) : (
                      <span className="wish-card__signature wish-card__signature--plain">
                        With love, always
                      </span>
                    )}
                  </div>
                  <span className="wish-card__glyph" aria-hidden="true">
                    {template.glyph}
                  </span>
                </footer>
              </article>

              <AnimatePresence>
                {generated ? (
                  <motion.div
                    className="wish-seal"
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.4, rotate: -35 }}
                    animate={{ opacity: 1, scale: 1, rotate: -8 }}
                    exit={{ opacity: 0, scale: 0.6, rotate: -20 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, mass: 0.7 }}
                  >
                    <span className="wish-seal__small">Sealed with</span>
                    <span className="wish-seal__big">love</span>
                    <span className="wish-seal__year">2027</span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            <div className="share-panel glass-deep" data-no-firework>
              <div className="share-panel__head">
                <span className="control-label">Send it their way</span>
                <span className="share-panel__hint">Works in any messaging app</span>
              </div>

              <div className="share-actions">
                <button
                  type="button"
                  className={cn('share-btn', copiedField === 'greeting' && 'is-copied')}
                  onClick={handleCopyGreeting}
                >
                  {copiedField === 'greeting' ? (
                    <CheckIcon className="size-[18px]" />
                  ) : (
                    <CopyIcon className="size-[18px]" />
                  )}
                  <span>{copiedField === 'greeting' ? 'Copied!' : 'Copy greeting'}</span>
                </button>

                <button
                  type="button"
                  className="share-btn share-btn--whatsapp"
                  onClick={handleWhatsApp}
                >
                  <WhatsAppIcon className="size-[18px]" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  className="share-btn"
                  onClick={handleNativeShare}
                  aria-label={
                    nativeShareSupported
                      ? 'Share this wish using your device'
                      : 'Share this wish — copies the greeting and link'
                  }
                >
                  <ShareIcon className="size-[18px]" />
                  <span>Share</span>
                </button>

                <button
                  type="button"
                  className={cn('share-btn', copiedField === 'link' && 'is-copied')}
                  onClick={handleCopyLink}
                >
                  {copiedField === 'link' ? (
                    <CheckIcon className="size-[18px]" />
                  ) : (
                    <LinkIcon className="size-[18px]" />
                  )}
                  <span>{copiedField === 'link' ? 'Link copied!' : 'Copy link'}</span>
                </button>
              </div>

              <div className="share-link">
                <LinkIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="share-link__label">Shareable link</span>
                <span className="share-link__url" title={shareUrl}>
                  {shareUrl}
                </span>
              </div>

              <p className="share-note">
                &ldquo;Share&rdquo; opens your device&rsquo;s share sheet when available. Otherwise
                it copies the greeting and link for you.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
