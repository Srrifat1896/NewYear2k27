import { createGreeting } from '../src/lib/greetings';
import { parseShareParams } from '../src/lib/share';

const SITE_ORIGIN = 'https://new-year2k27.vercel.app';
const PREVIEW_CRAWLER = /whatsapp|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|discordbot/i;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function makeDestination(greeting: ReturnType<typeof createGreeting>): URL {
  const destination = new URL('/', SITE_ORIGIN);
  if (greeting.to) destination.searchParams.set('to', greeting.to);
  if (greeting.from) destination.searchParams.set('from', greeting.from);
  destination.searchParams.set('template', greeting.template.id);
  destination.hash = 'wishes';
  return destination;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const requestUrl = new URL(request.url);
    const greeting = createGreeting(parseShareParams(requestUrl.search));
    const destination = makeDestination(greeting);
    const userAgent = request.headers.get('user-agent') ?? '';

    // People who tap the WhatsApp card go straight to their personalized wish.
    if (!PREVIEW_CRAWLER.test(userAgent)) {
      return Response.redirect(destination, 302);
    }

    const title = `Dear ${greeting.displayTo}, Happy New Year 2027! ✨`;
    const description = greeting.shareText.replace(/\s+/g, ' ').trim();
    const safeTitle = escapeHtml(title);
    const safeDescription = escapeHtml(description);
    const safeUrl = escapeHtml(requestUrl.toString());
    const safeDestination = escapeHtml(destination.toString());
    const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow">
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDescription}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Hello 2027">
    <meta property="og:title" content="${safeTitle}">
    <meta property="og:description" content="${safeDescription}">
    <meta property="og:url" content="${safeUrl}">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${safeTitle}">
    <meta name="twitter:description" content="${safeDescription}">
  </head>
  <body>
    <p><a href="${safeDestination}">Open your New Year wish</a></p>
  </body>
</html>`;

    return new Response(html, {
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  },
};
