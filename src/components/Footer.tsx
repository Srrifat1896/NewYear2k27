import { ArrowUpIcon, StarsMark } from './Icons';

const FOOTER_LINKS = [
  { href: '#celebrate', label: 'Celebrate' },
  { href: '#wishes', label: 'Wishes' },
  { href: '#message', label: 'Message' },
] as const;

export function Footer() {
  return (
    <footer className="site-footer" data-no-firework>
      <div className="footer-inner">
        <div className="footer-top">
          <a href="#night" className="footer-brand" aria-label="Hello 2027 — back to the top">
            <StarsMark className="size-7" />
            <span className="footer-brand__text" aria-hidden="true">
              <span>Hello</span>
              <strong>2027</strong>
            </span>
          </a>

          <p className="footer-quote">Here&rsquo;s to the light ahead.</p>

          <nav className="footer-nav" aria-label="Footer navigation">
            {FOOTER_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="footer-nav__link">
                {link.label}
              </a>
            ))}
            <a href="#night" className="footer-nav__top">
              <ArrowUpIcon className="size-3.5" />
              Back to top
            </a>
          </nav>
        </div>

        <div className="footer-bottom">
          <p>&copy; 2027 Hello 2027. Made with light for new beginnings.</p>
          <p className="footer-meta">
            <span>Dhaka, Bangladesh · GMT+6</span>
            <span className="footer-meta__dot" aria-hidden="true" />
            <span>Fireworks rendered live in your browser</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
