import { ExternalLink, MessageCircle } from 'lucide-react';

// Keep support opt-in and separate from the local task/notes database.
export const SUPPORT_URL = 'https://goftino.com/c/Tb6bAt';

export function SupportLink() {
  return <a className="vr-menu-row no-underline" href={SUPPORT_URL}
    target="_blank" rel="noopener noreferrer">
    <span className="vr-menu-icon"><MessageCircle size={20} aria-hidden="true"/></span>
    <span className="vr-menu-copy"><strong>پشتیبانی و بازخورد</strong></span>
    <ExternalLink className="vr-menu-chevron" size={17} aria-hidden="true"/>
  </a>;
}
