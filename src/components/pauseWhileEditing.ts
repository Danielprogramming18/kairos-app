// Treat moves between fields as one edit so the scene doesn't restart
// between keystrokes or as the keyboard slides away.
export function pauseWhileEditing(change:(editing:boolean)=>void){
  let timer=0, editing=false;
  const sync=()=>{
    clearTimeout(timer);
    if(document.activeElement?.matches('textarea,input:not([type=checkbox],[type=radio],[type=range],[type=file]),[contenteditable=true]')){
      if(!editing)change(true);
      editing=true;
    }else if(editing){
      timer=window.setTimeout(()=>{
        editing=false;
        change(false);
      },350);
    }
  };
  document.addEventListener('focusin',sync);
  document.addEventListener('focusout',sync);
  sync();
  return ()=>{
    clearTimeout(timer);
    document.removeEventListener('focusin',sync);
    document.removeEventListener('focusout',sync);
  };
}
