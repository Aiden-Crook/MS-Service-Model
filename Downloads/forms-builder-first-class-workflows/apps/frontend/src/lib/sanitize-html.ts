import DOMPurify from 'dompurify';

// Shared by every field renderer that sanitizes user/tenant-authored HTML (labels, help text,
// option labels, summary values, etc.) before rendering it via dangerouslySetInnerHTML. This
// used to be a config object copy-pasted across ~16 files that accidentally included 'script'
// in ADD_TAGS - browsers don't execute innerHTML-inserted <script> tags, so that specific
// mistake wasn't directly exploitable, but it was needless risk with zero feature value, so
// 'script' has been dropped entirely here.
//
// iframe/embed/object ARE a real, live vector though: with a bare `src` attribute allowed,
// any field label/help text can embed a full-page iframe pointing at an attacker-controlled
// URL - a convincing phishing overlay on top of a legitimate form. Proved this live. Since
// these tags exist to support legitimate embeds (YouTube/Vimeo/Google Maps widgets in rich
// text), the fix is a host allowlist + sandboxing on the src, not removing the tags outright.
const ALLOWED_EMBED_HOSTS = [
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'www.google.com', // Google Maps embeds (google.com/maps/embed)
];

function isAllowedEmbedUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl, window.location.href);
    if (url.protocol !== 'https:') return false;
    return ALLOWED_EMBED_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

let hooksRegistered = false;

function registerEmbedHostAllowlistHook() {
  if (hooksRegistered) return;
  hooksRegistered = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    const tag = node.tagName?.toLowerCase();
    if (tag !== 'iframe' && tag !== 'embed' && tag !== 'object') return;

    const urlAttr = tag === 'object' ? 'data' : 'src';
    const url = node.getAttribute(urlAttr);

    if (!url || !isAllowedEmbedUrl(url)) {
      node.removeAttribute(urlAttr);
      return;
    }

    if (tag === 'iframe') {
      // Confines the embed even though it's from an allowlisted host: no reaching out of the
      // frame to navigate/alert/etc. Known video/map embed providers only need script +
      // same-origin (for their own player controls) to function correctly.
      node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      node.setAttribute('referrerpolicy', 'no-referrer');
    }
  });
}

export const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'sandbox', 'referrerpolicy'],
};

export function sanitizeFormHtml(html: string): string {
  registerEmbedHostAllowlistHook();
  return DOMPurify.sanitize(html, sanitizeConfig) as unknown as string;
}
