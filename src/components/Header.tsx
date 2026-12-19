import { ValorostBrand } from './ValorostBrand';
import { AlertCircle, ChevronRight, Loader2, Moon, Sun } from 'lucide-react';
import type { ThemePreference, ResolvedTheme } from '../utils/themeManager';
export type { ThemePreference, ResolvedTheme };
export function ThemeToggle({night,onToggle}:{night:boolean;onToggle:()=>void}) {
  const label = night ? 'رفتن به حالت روز' : 'رفتن به حالت شب';
  const Icon = night ? Sun : Moon;
  return <button type="button" className="vr-theme-toggle" aria-label={label} title={label} onClick={onToggle}>
    <Icon size={23} strokeWidth={1.85} aria-hidden="true"/>
  </button>;
}

interface HeaderProps {
  themeToggle?: React.ReactNode;
  isHome?: boolean;
  plain?: boolean;
  onGoHome?: () => void;
  pageTitle: string;
  backLabel?: string;
  storageStatus?: 'initializing' | 'idle' | 'ready' | 'saving' | 'saved' | 'error';
}
export function Header({themeToggle,isHome=false,plain=false,onGoHome,pageTitle,backLabel='بازگشت به خانه',storageStatus='idle'}:HeaderProps) {
  return <header className={`valorost-header ${isHome?'valorost-header-home':''}`}><div className="valorost-header-inner"><div><div className="vr-page-header">
    {!isHome && <button className="valorost-back" onClick={onGoHome} aria-label={backLabel}><ChevronRight size={23}/></button>}
    {isHome && themeToggle}
    <h1>{pageTitle}</h1>
    {storageStatus==='saving'&&<Loader2 className="animate-spin text-token-muted" size={15} aria-label="در حال ذخیره"/>}
    {storageStatus==='error'&&<span role="alert" className="text-red-500"><AlertCircle size={18}/><span className="sr-only">خطا در ذخیره</span></span>}
    {!isHome && themeToggle}
    {isHome&&plain&&<ValorostBrand/>}
  </div></div></div></header>;
}
