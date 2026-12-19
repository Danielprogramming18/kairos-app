import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';

// Keep the form's real select for labels, validation and controlled React changes.
export function ChoiceMenu() {
  const [field, setField] = useState<HTMLSelectElement | null>(null);
  const [query, setQuery] = useState('');
  const panel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!window.HTMLDialogElement?.prototype.showModal) return;
    function open(event: MouseEvent | KeyboardEvent) {
      const target = event.target;
      if (!(target instanceof HTMLSelectElement) || target.multiple || target.size > 1 ||
          target.matches(':disabled') || event.defaultPrevented) return;
      if (event instanceof KeyboardEvent && !['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(event.key)) return;
      if (event instanceof MouseEvent && event.button !== 0) return;
      event.preventDefault();
      if (panel.current?.open) return;
      target.focus({preventScroll:true});
      setQuery('');
      setField(target);
    }
    const dismiss = () => panel.current?.close();
    document.addEventListener('mousedown', open, true);
    document.addEventListener('click', open, true);
    document.addEventListener('keydown', open, true);
    window.addEventListener('hashchange', dismiss);
    return () => {
      document.removeEventListener('mousedown', open, true);
      document.removeEventListener('click', open, true);
      document.removeEventListener('keydown', open, true);
      window.removeEventListener('hashchange', dismiss);
    };
  }, []);

  useEffect(() => {
    if (!field || !panel.current) return;
    const dialog = panel.current;
    dialog.showModal();
    // On touch, let the user browse before choosing to bring up the keyboard.
    const options=dialog.querySelector<HTMLElement>('.vr-options');
    const selected=options?.querySelector<HTMLElement>('button[aria-pressed=true]:enabled') ??
      options?.querySelector<HTMLElement>('button:enabled');
    const search=window.matchMedia('(pointer:coarse)').matches ? null : dialog.querySelector('input');
    (search??selected)?.focus({preventScroll:true});
    if(!search && options && selected){
      const offset=selected.getBoundingClientRect().top-options.getBoundingClientRect().top;
      if(offset+selected.offsetHeight>options.clientHeight)options.scrollTop+=offset-options.clientHeight+selected.offsetHeight;
    }
  }, [field]);

  if (!field) return null;
  // An enclosing label also contains the select, including every option.
  const label=field.labels?.[0]?.cloneNode(true) as HTMLElement|undefined;
  label?.querySelectorAll('select, input, textarea, small, svg').forEach(node=>node.remove());
  const title=field.getAttribute('aria-label')||label?.textContent?.trim()||'انتخاب گزینه';
  const options = Array.from(field.options);
  const matches = options.filter(option => !option.hidden && option.label.toLowerCase().includes(query.trim().toLowerCase()));
  function choose(option: HTMLOptionElement) {
    panel.current?.close();
    if (!field?.isConnected || field.matches(':disabled') || option.selected || !field.contains(option)) return;
    field.selectedIndex = option.index;
    field.dispatchEvent(new Event('change', {bubbles:true}));
  }
  return createPortal(
    <dialog ref={panel} dir="rtl" aria-label={title} className="vr-picker"
      onClose={() => setField(null)}
      onClick={event => { if (event.target === event.currentTarget) panel.current?.close(); }}
      onKeyDown={event => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        if (event.target instanceof HTMLInputElement && ['Home','End'].includes(event.key)) return;
        event.preventDefault();
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.vr-options button:enabled'));
        const pos = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : pos + (event.key === 'ArrowDown' ? 1 : -1);
        buttons[Math.max(0, Math.min(next, buttons.length - 1))]?.focus();
      }}>
      <div>
        <header><strong>{title}</strong><button type="button" aria-label="بستن" onClick={() => panel.current?.close()}><X size={19}/></button></header>
        {options.length > 7 && <input type="search" aria-label="جست‌وجوی گزینه‌ها" placeholder="جست‌وجو…" value={query} onChange={event => setQuery(event.target.value)} />}
        <div className="vr-options">
          {matches.map(option => <button type="button" key={option.index} disabled={option.matches(':disabled')}
            aria-pressed={option.selected} onClick={() => choose(option)}>
            {option.label}{option.selected && <Check size={18}/>}
          </button>)}
          {!matches.length && <p>گزینه‌ای پیدا نشد</p>}
        </div>
      </div>
    </dialog>, document.body);
}
