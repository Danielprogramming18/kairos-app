import {useState} from 'react';
import {MessageCircle} from 'lucide-react';
import {useKeyboardViewport} from '../utils/useKeyboardViewport';
import {useOnline, useSupportChat} from './SupportLink';
import {ValorostBrand} from './ValorostBrand';

// Opening the chat does not imply a message was sent.
export function WelcomeMessage({onContinue}:{onContinue:()=>void}) {
  const [opened,setOpened] = useState(false);
  useKeyboardViewport();
  const online = useOnline();
  const chat = useSupportChat();
  return <section className="vr-welcome" dir="rtl" aria-labelledby="welcome-title">
    <div className="vr-welcome-view">
      <div className="vr-welcome-art">
        <img alt="" src={import.meta.env.BASE_URL+'kairos-intro/kairos-intro-assets/sprout.webp'}/>
        <ValorostBrand/>
      </div>
      <div className="vr-welcome-body">
        <span>دوست داریم باهات آشنا بشیم</span>
        <h1 id="welcome-title">دوست داری چی رو رشد بدی؟</h1>
        <p>«تمرکز»؟ «نظم»؟ «آرامش»؟ حتی یه کلمه از تو بهمون کمک می‌کنه بفهمیم کجای والوروست رو بهتر کنیم.</p>
        <p role="status">{!online
          ? 'الان آفلاینی. بعداً از بخش «بیشتر» می‌تونی بهمون پیام بدی.'
          : 'هنوز نمی‌دونی؟ یه «سلام» هم خوشحالمون می‌کنه.'}</p>
        {online && <button type="button" aria-haspopup="dialog" className="vr-welcome-open"
          onClick={()=>{setOpened(true);chat.open();}}>
          <MessageCircle size={20} aria-hidden="true"/>
          {opened?'باز کردن دوبارهٔ گفتگو':'گفت‌وگو با تیم والوروست'}
        </button>}
        <button type="button" className="vr-welcome-skip" onClick={onContinue}>
          {opened||!online?'ورود به والوروست':'فعلاً بدون پیام وارد می‌شم'}
        </button>
        {chat.panel}
      </div>
    </div>
  </section>;
}
