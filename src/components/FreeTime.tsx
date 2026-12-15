import {useState} from 'react';
import {usePlanning} from '../app/PlanningContext';
import {createEntityId} from '../domain/models';
import {remainingAvailability} from '../utils/planningEngine';
import type {Task} from '../types';
import {useClock} from './PlanningShared';

const time=(ms:number)=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
export function FreeTime({date,tasks}:{date:string;tasks:Task[]}) {
 const {state,ready,busy,change}=usePlanning(), now=useClock();
 const summary=remainingAvailability(state,tasks,date,now);
 const [start,setStart]=useState('09:00'),[end,setEnd]=useState('17:00');
 const [message,setMessage]=useState('');
 const dated=state.availability.filter(w=>w.date===date);
 if(!ready)return null;
 return <details className="vr-fold vr-free-time"><summary>وقت آزاد {summary.configured&&<span>{summary.minutes} دقیقه</span>}</summary>
   {summary.configured ? <><p>زمان باقی‌مانده از بازه‌های قابل برنامه‌ریزی این روز: {summary.minutes} دقیقه</p>
   {summary.intervals.map(i=><div className="vr-free-slot" key={i.start}><bdi>{time(i.start)} – {time(i.end)}</bdi><span>{Math.floor((i.end-i.start)/60000)} دقیقه</span></div>)}</>:<p>برای محاسبه، بازه‌ای که در این روز در اختیار داری مشخص کن.</p>}
   <p>فقط تعهدهای زمانی و برنامه‌های ثبت‌شده محاسبه می‌شوند؛ کارهای بدون ساعت و رویدادهای بدون مدت کسر نمی‌شوند.</p>
   <form onSubmit={async e=>{e.preventDefault();if(start>=end)return;const ok=await change(s=>{s.availability.push({id:createEntityId('window'),date,start,end});});setMessage(ok?'بازه ذخیره شد.':'ذخیره انجام نشد.');}}>
     <div className="vr-free-inputs"><label>از ساعت<input type="time" value={start} onChange={e=>setStart(e.target.value)} required/></label><label>تا ساعت<input type="time" value={end} onChange={e=>setEnd(e.target.value)} required/></label></div>
     <button type="submit" disabled={busy||start>=end}>ثبت بازهٔ آزاد</button>
   </form>
   {dated.map(w=><div className="vr-free-slot" key={w.id}><bdi>{w.start} – {w.end}</bdi><button disabled={busy} onClick={()=>void change(s=>{s.availability=s.availability.filter(x=>x.id!==w.id);})}>حذف بازه</button></div>)}
   {message&&<p role="status">{message}</p>}
 </details>;
}
