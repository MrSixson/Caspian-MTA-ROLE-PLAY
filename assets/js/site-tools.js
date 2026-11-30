(() => {
  const makeButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);return b;};
  document.querySelectorAll('input[data-password-toggle="true"]').forEach(input=>{
    if(input.dataset.toggleReady)return;input.dataset.toggleReady='true';
    const button=makeButton('نمایش رمز',()=>{const show=input.type==='password';input.type=show?'text':'password';button.textContent=show?'مخفی‌کردن رمز':'نمایش رمز';button.setAttribute('aria-pressed',String(show));});
    button.className='btn secondary password-toggle';button.setAttribute('aria-controls',input.id);button.setAttribute('aria-pressed','false');input.insertAdjacentElement('afterend',button);
  });
  if(!document.querySelector('.site-tools')){
    const tools=document.createElement('nav');tools.className='site-tools';tools.setAttribute('aria-label','ابزارهای صفحه');
    const announce=(message)=>{let live=document.getElementById('site-tool-status');if(!live){live=document.createElement('span');live.id='site-tool-status';live.className='sr-only';live.setAttribute('aria-live','polite');tools.append(live);}live.textContent=message;};
    tools.append(makeButton('کپی لینک',async()=>{try{await navigator.clipboard.writeText(location.href);announce('لینک صفحه کپی شد.');}catch{announce('کپی خودکار در این مرورگر در دسترس نیست.');}}));
    tools.append(makeButton('اشتراک‌گذاری',async()=>{if(navigator.share){try{await navigator.share({title:document.title,url:location.href});}catch(error){if(error.name!=='AbortError')announce('اشتراک‌گذاری انجام نشد.');}}else{try{await navigator.clipboard.writeText(location.href);announce('لینک صفحه کپی شد.');}catch{announce('اشتراک‌گذاری در این مرورگر پشتیبانی نمی‌شود.');}}}));
    tools.append(makeButton('بالای صفحه ↑',()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})));
    document.body.append(tools);
  }
  document.querySelectorAll('img:not([loading])').forEach(img=>{if(!img.closest('header')){img.loading='lazy';img.decoding='async';}});
  document.querySelectorAll('.portal-nav a').forEach(link=>{const target=link.getAttribute('href')?.split('/').pop();if(target&&target===location.pathname.split('/').pop())link.setAttribute('aria-current','page');});
})();
