import {useEffect, useRef, useState} from 'react';
import {ValorostBrand} from './ValorostBrand';
import {createPortal} from 'react-dom';
import {ChevronLeft, MessageCircle, RefreshCw, X} from 'lucide-react';

const chatUrl='https://www.goftino.com/c/Tb6bAt';

export function useOnline() {
  const [online,setOnline]=useState(()=>navigator.onLine!==false);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine!==false);
    window.addEventListener('online',update);
    window.addEventListener('offline',update);
    return ()=>{
      window.removeEventListener('online',update);
      window.removeEventListener('offline',update);
    };
  },[]);
  return online;
}

// The Android host intercepts this gesture in its local-only WebView. The
// separate chat WebView has no database bridge or access to the app's files.
export function useSupportChat() {
  const [visible,setVisible]=useState(false);
  const opener=useRef<HTMLElement|null>(null);
  function open(e?: React.MouseEvent<HTMLElement>){
    opener.current=e?.currentTarget ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const bundled=location.protocol==='file:'||location.hostname==='appassets.androidplatform.net';
    if(bundled && new URLSearchParams(location.search).get('support')==='dialog'){
      location.assign('kairos://support');
    }else{
      setVisible(true);
    }
  }
  return {open, panel:visible?createPortal(<SupportPanel dismiss={()=>{setVisible(false);const button=opener.current;requestAnimationFrame(()=>button?.focus({preventScroll:true}));}}/>,document.body):null};
}

function SupportPanel({dismiss}:{dismiss:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const online=useOnline();
  const [attempt,setAttempt]=useState(0);
  const [loading,setLoading]=useState<'wait'|'slow'|'done'>('wait');
  useEffect(()=>{
    const node=dialog.current!;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    node.showModal();
    return ()=>{
      node.close();
      document.body.style.overflow=previous;
    };
  },[]);
  useEffect(()=>{
    if(!online||loading!=='wait')return;
    const timer=window.setTimeout(()=>setLoading('slow'),15000);
    return ()=>clearTimeout(timer);
  },[online,attempt,loading]);
  return <dialog ref={dialog} className="vr-chat" dir="rtl" aria-label="پشتیبانی والوروست"
    onCancel={event=>{event.preventDefault();dismiss();}}
    onClick={event=>{if(event.target===event.currentTarget)dismiss();}}>
    <div className="vr-chat-body">
      <header>
        <ValorostBrand/>
        <button type="button" aria-label="بارگذاری دوباره گفتگو" disabled={!online}
          onClick={()=>{setLoading('wait');setAttempt(n=>n+1);}}><RefreshCw size={17}/></button>
        <button type="button" aria-label="بستن گفتگو" onClick={dismiss}><X size={21}/></button>
      </header>
      {online && loading==='done' && <button className="vr-chat-retry" onClick={()=>{setLoading('wait');setAttempt(n=>n+1);}}>اگر گفتگو باز نشد، دوباره تلاش کن</button>}
      {online && <iframe key={attempt} title="گفتگو با پشتیبانی" src={chatUrl}
        referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms"
        onLoad={()=>setLoading('done')}/>}
      {(!online||loading!=='done')&&<div className="vr-chat-status" role="status">
        {!online?'برای گفتگو به اینترنت وصل شو.':loading==='slow'?'اتصال طول کشید. می‌تونی دوباره تلاش کنی.':'در حال باز کردن گفتگو…'}
      </div>}
    </div>
  </dialog>;
}

export function SupportLink() {
  const chat=useSupportChat();
  return <>
    <button className="vr-menu-row" type="button" onClick={chat.open} aria-haspopup="dialog">
      <span className="vr-menu-icon"><MessageCircle size={20} aria-hidden="true"/></span>
      <span className="vr-menu-copy"><strong>پشتیبانی و بازخورد</strong></span>
      <ChevronLeft className="vr-menu-chevron" size={17} aria-hidden="true"/>
    </button>
    {chat.panel}
  </>;
}
