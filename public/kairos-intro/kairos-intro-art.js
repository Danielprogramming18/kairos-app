// These tiny exercises live in the introduction only. No app storage or audio.
window.drawValorostDemo = (el, slide) => {
  el.replaceChildren();
  const leaf = '<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.4"><path d="M24 42V31C24 19 41 16 42 12Q43 30 24 31M24 34C24 22 8 24 5 14Q4 32 24 34M13 42h22"/></svg>';
  const check = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';
  if (slide === 'planning') {
    el.innerHTML = '<div class="paper"><div class="mini-title">امروز <small>نمونه</small></div>' +
      '<button class="task" aria-pressed="false"><span>' + check + '</span><b>دو صفحه کتاب بخونم</b></button></div>';
    const task = el.querySelector('button');
    task.onclick = () => task.setAttribute('aria-pressed', String(task.getAttribute('aria-pressed') !== 'true'));
  }
  if (slide === 'focus') {
    el.innerHTML = '<button class="timer" aria-label="شروع تایمر آزمایشی" aria-pressed="false">' +
      '<svg class="ticks" viewBox="0 0 200 200" aria-hidden="true">' +
      Array.from({length:60}, (_,n) => '<path transform="rotate(' + n*6 + ' 100 100)" d="M100 6v' + (n%5 ? 7 : 12) + '"/>').join('') +
      '</svg><b dir="ltr">25:00</b><span>شروع</span></button>';
    const button = el.querySelector('button');
    let timer, remaining = 1500, end;
    function setRunning(active) {
      clearInterval(timer);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', (active ? 'توقف' : 'شروع') + ' تایمر آزمایشی');
      button.querySelector('span').textContent = active ? 'مکث' : remaining === 1500 ? 'شروع' : 'ادامه';
      if (active) {
        end = Date.now() + remaining * 1000;
        timer = setInterval(() => {
          remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
          if (!remaining) { remaining = 1500; setRunning(false); }
          button.querySelector('b').textContent = [Math.floor(remaining / 60), remaining % 60].map(n => String(n).padStart(2,'0')).join(':');
        }, 1000);
      }
    }
    button.onclick = () => setRunning(button.getAttribute('aria-pressed') === 'false');
    return () => clearInterval(timer);
  }
  if (slide === 'habits') {
    el.innerHTML = '<div class="paper"><div class="mini-title">' + leaf + 'مطالعهٔ روزانه<small>نمونه</small></div>' +
      '<div class="days" aria-hidden="true">' + [1,1,0,1,1,1,0].map(done => '<i>' + (done ? check : '') + '</i>').join('') +
      '</div><button class="record" aria-pressed="false">ثبت امروز</button></div>';
    const button = el.querySelector('button');
    button.onclick = () => {
      const done = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(done));
      el.querySelector('i:last-child').innerHTML = done ? check : '';
      button.textContent = done ? 'امروز هم خوندم' : 'ثبت امروز';
    };
  }
  if (slide === 'offline') {
    el.innerHTML = '<div class="device" aria-hidden="true">' + leaf + '<span>' + check + '</span></div>';
  }
  return () => {};
};
