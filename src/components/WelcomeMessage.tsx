import {useKeyboardViewport} from '../utils/useKeyboardViewport';
import {useRef, useState} from 'react';
import {MessageCircle} from 'lucide-react';
import {useOnline, useSupportChat} from './SupportLink';
import {ValorostBrand} from './ValorostBrand';

const hello='سلام! تازه به والوروست پیوستم 👋';
const later='بعداً';
type Result='idle'|'opened'|'manual'|'copied';

// The public chat link has no delivery callback. Never put the draft in the URL,
// local storage or a background queue. Only the visitor sends it in Goftino.
export function WelcomeMessage({onContinue}:{onContinue:()=>void}) {
  const [message,setMessage]=useState(hello);
  const [result,setResult]=useState<Result>('idle');
  useKeyboardViewport();
  const online=useOnline();
  const chat=useSupportChat();
  const field=useRef<HTMLTextAreaElement>(null);
  const revision=useRef(0);
  const edit=(text:string)=>{
    revision.current++;
    setMessage(text);
    setResult('idle');
  };
  function open(){
    const input=field.current;
    if(!input||!message.trim()||!online)return;
    const show=()=>{
      revision.current++;
      setResult('opened');
      chat.open();
    };
    if(result==='manual'||result==='copied'){show();return;}
    let copied=false;
    try{
      input.readOnly=true;
      input.focus({preventScroll:true});
      input.select();
      input.setSelectionRange(0,input.value.length);
      copied=document.execCommand('copy');
    }catch{ /* Try the asynchronous API below. */ }
    finally{input.readOnly=false;input.blur();}
    if(copied){show();return;}
    const id=++revision.current;
    setResult('manual');
    input.focus();
    input.select();
    navigator.clipboard?.writeText?.(message).then(()=>{
      if(id===revision.current){
        input.blur();
        setResult('copied');
      }
    }).catch(()=>{ /* The selected draft can still be copied by hand. */ });
  }
  const ready=online&&!!message.trim();
  return <section className="vr-welcome" dir="rtl" aria-labelledby="welcome-title">
    <div className="vr-welcome-body">
      <ValorostBrand/>
      <h1 id="welcome-title">دوست داریم باهات آشنا بشیم</h1>
      <p>اگه دوست داری، بگو چی صدات کنیم. یه سلام هم کافیه!</p>
      <textarea ref={field} rows={3} maxLength={500} dir="auto" aria-label="پیام به تیم والوروست"
        value={message} onChange={event=>edit(event.target.value)} placeholder="پیامت رو اینجا بنویس…"/>
      {(!message.trim()||message===hello||message===later)&&
        <button type="button" className="vr-welcome-preset" onClick={()=>edit(message===later?hello:later)}>
          {message===later?'متن آمادهٔ «سلام»':'متن آمادهٔ «بعداً»'}
        </button>}
      <p className="vr-welcome-status" role="status">{!online
        ?'الان آفلاینی. بعداً از بخش «بیشتر» می‌تونی پیام بدی.'
        :result==='manual'?'کپی خودکار انجام نشد. متن رو کپی کن و در گفتینو بفرست.'
        :result==='copied'?'متن کپی شد. گفتینو رو باز کن، متن رو بچسبون و بفرست.'
        :result==='opened'?'هر وقت آماده‌ای، وارد والوروست شو.'
        :'متن رو توی پنجرهٔ گفتگو بچسبون و خودت بفرست.'}</p>
      <button type="button" aria-haspopup="dialog" className="vr-welcome-open" disabled={!ready} onClick={open}>
        {result==='idle'?'کپی متن و باز کردن گفتگو':'باز کردن گفتگو'} <MessageCircle size={18} aria-hidden="true"/>
      </button>
      {chat.panel}
      <button type="button" className="vr-welcome-skip" onClick={onContinue}>
        {result==='opened'?'ورود به والوروست':'رد شدن بدون پیام'}
      </button>
    </div>
  </section>;
}
