import { ExternalLink, MessageCircle } from 'lucide-react';

// Keep support opt-in and separate from the local task/notes database.
export const SUPPORT_URL = 'https://goftino.com/c/Tb6bAt';

// The Android host routes main-frame link taps to the system browser.
// It does not create child WebViews for target=_blank.
export function supportTarget() {
  return location.protocol==='file:' || location.hostname==='appassets.androidplatform.net'
    ? '_self' : '_blank';
}

export function SupportLink() {
  return <a className="vr-menu-row no-underline" href={SUPPORT_URL}
    target={supportTarget()} rel="noopener noreferrer">
    <span className="vr-menu-icon"><MessageCircle size={20} aria-hidden="true"/></span>
    <span className="vr-menu-copy"><strong>پشتیبانی و بازخورد</strong></span>
    <ExternalLink className="vr-menu-chevron" size={17} aria-hidden="true"/>
  </a>;
}
