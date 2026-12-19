import { ValorostBrand } from './ValorostBrand';
import { AlertCircle, ChevronRight, Loader2 } from 'lucide-react';
import type { ThemePreference, ResolvedTheme } from '../utils/themeManager';
export type { ThemePreference, ResolvedTheme };
interface HeaderProps {
  isHome?: boolean;
  plain?: boolean;
  onGoHome?: () => void;
  pageTitle: string;
  backLabel?: string;
  storageStatus?: 'initializing' | 'idle' | 'ready' | 'saving' | 'saved' | 'error';
}
export function Header({isHome=false,plain=false,onGoHome,pageTitle,backLabel='بازگشت به خانه',storageStatus='idle'}:HeaderProps) {
  return <header className={`valorost-header ${isHome?'valorost-header-home':''}`}><div className="valorost-header-inner"><div><div className="vr-page-header">
    {!isHome && <button className="valorost-back" onClick={onGoHome} aria-label={backLabel}><ChevronRight size={23}/></button>}
    <h1>{pageTitle}</h1>
    {storageStatus==='saving'&&<Loader2 className="animate-spin text-token-muted" size={15} aria-label="در حال ذخیره"/>}
    {storageStatus==='error'&&<span role="alert" className="text-red-500"><AlertCircle size={18}/><span className="sr-only">خطا در ذخیره</span></span>}
    {isHome&&plain&&<ValorostBrand/>}
  </div></div></div></header>;
}
