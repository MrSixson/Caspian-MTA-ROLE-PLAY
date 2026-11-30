(() => {
  const makeButton = (label, action, className = '') => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = className;
    button.addEventListener('click', action);
    return button;
  };
  const pages = [
    { href: 'index.html', title: 'صفحه اصلی', terms: 'خانه شروع کاسپین معرفی' },
    { href: 'guide.html', title: 'راهنمای ورود به بازی', terms: 'نصب اتصال شروع بازی راهنما' },
    { href: 'faq.html', title: 'سؤالات پرتکرار', terms: 'سوال پاسخ پرسش faq' },
    { href: 'tickets.html', title: 'مرکز پشتیبانی و تیکت', terms: 'درخواست مشکل پیگیری پشتیبانی' },\n    { href: 'account.html', title: 'ورود و ساخت حساب', terms: 'ورود ثبت نام عضویت حساب کاربری رمز عبور' },
    { href: 'staff.html', title: 'تیم مدیریت کاسپین', terms: 'ادمین مدیران رتبه staff' },
    { href: 'support.html', title: 'حمایت مالی رسمی', terms: 'donito کمک حمایت مالی' },
    { href: 'contact.html', title: 'راه‌های ارتباطی', terms: 'دیسکورد اینستاگرام teamspeak ارتباط' },
    { href: 'status.html', title: 'وضعیت سرویس‌ها', terms: 'وضعیت سرور آنلاین بازیکن status' },
    { href: 'updates.html', title: 'اخبار و تغییرات', terms: 'اطلاعیه خبر بروزرسانی آپدیت' }
  ];
  const normalize = (value) => String(value || '').toLocaleLowerCase('fa').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').trim();
  const writeClipboard = async (value) => {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return; }
    const field = document.createElement('textarea');
    field.value = value; field.setAttribute('readonly', '');
    field.style.position = 'fixed'; field.style.opacity = '0';
    document.body.append(field); field.select();
    const copied = document.execCommand('copy'); field.remove();
    if (!copied) throw new Error('Clipboard unavailable');
  };

  const searchDialog = document.createElement('dialog');
  searchDialog.className = 'site-search-dialog';
  searchDialog.setAttribute('aria-labelledby', 'site-search-title');
  const searchTitle = document.createElement('h2');
  searchTitle.id = 'site-search-title'; searchTitle.textContent = 'جست‌وجوی کاسپین';
  const searchInput = document.createElement('input');
  searchInput.type = 'search'; searchInput.placeholder = 'مثلاً تیکت، راهنما، وضعیت سرور...';
  searchInput.setAttribute('aria-label', 'عبارت مورد جست‌وجو');
  const searchCount = document.createElement('p');
  searchCount.className = 'search-count'; searchCount.setAttribute('aria-live', 'polite');
  searchCount.textContent = 'برای جست‌وجو عبارتت را بنویس.';
  const searchResults = document.createElement('ul'); searchResults.className = 'search-results';
  const closeSearch = makeButton('بستن', () => searchDialog.close(), 'btn secondary');
  searchDialog.append(searchTitle, searchInput, searchCount, searchResults, closeSearch);
  document.body.append(searchDialog);
  const renderResults = () => {
    const query = normalize(searchInput.value);
    searchResults.replaceChildren();
    const matches = query ? pages.filter((page) => normalize(page.title + ' ' + page.terms).includes(query)) : pages.slice(0, 5);
    searchCount.textContent = query ? (matches.length ? matches.length + ' نتیجه پیدا شد.' : 'نتیجه‌ای پیدا نشد.') : 'صفحه‌های پرکاربرد';
    matches.forEach((page) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = page.href; link.textContent = page.title;
      item.append(link); searchResults.append(item);
    });
  };
  searchInput.addEventListener('input', renderResults);
  const openSearch = () => {
    if (typeof searchDialog.showModal === 'function') {
      if (!searchDialog.open) searchDialog.showModal();
      renderResults(); searchInput.focus();
    }
  };

  if (!document.querySelector('.site-tools')) {
    const tools = document.createElement('nav');
    tools.className = 'site-tools'; tools.setAttribute('aria-label', 'ابزارهای صفحه');
    const announce = (message) => {
      let live = document.getElementById('site-tool-status');
      if (!live) {
        live = document.createElement('span'); live.id = 'site-tool-status'; live.className = 'sr-only';
        live.setAttribute('aria-live', 'polite'); tools.append(live);
      }
      live.textContent = message;
    };
    tools.append(makeButton('جست‌وجو', openSearch, 'site-search-trigger'));
    tools.append(makeButton('کپی لینک', async () => {
      try { await writeClipboard(location.href); announce('لینک صفحه کپی شد.'); }
      catch { announce('کپی خودکار در این مرورگر در دسترس نیست.'); }
    }));
    tools.append(makeButton('اشتراک‌گذاری', async () => {
      if (navigator.share) {
        try { await navigator.share({ title: document.title, url: location.href }); }
        catch (error) { if (error.name !== 'AbortError') announce('اشتراک‌گذاری انجام نشد.'); }
      } else {
        try { await writeClipboard(location.href); announce('لینک صفحه کپی شد.'); }
        catch { announce('اشتراک‌گذاری در این مرورگر پشتیبانی نمی‌شود.'); }
      }
    }));
    tools.append(makeButton('بالای صفحه ↑', () => window.scrollTo({
      top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    })));
    document.body.append(tools);
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); openSearch();
    } else if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault(); openSearch();
    }
  });

  document.querySelectorAll('input[data-password-toggle="true"]').forEach((input) => {
    if (input.dataset.toggleReady) return;
    input.dataset.toggleReady = 'true';
    const button = makeButton('نمایش رمز', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'مخفی‌کردن رمز' : 'نمایش رمز';
      button.setAttribute('aria-pressed', String(show));
    }, 'btn secondary password-toggle');
    button.setAttribute('aria-controls', input.id); button.setAttribute('aria-pressed', 'false');
    input.insertAdjacentElement('afterend', button);
  });

  document.querySelectorAll('img:not([loading])').forEach((img) => {
    if (!img.closest('header')) { img.loading = 'lazy'; img.decoding = 'async'; }
  });
  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.portal-nav a, .main-nav a').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (href === currentPage) { link.setAttribute('aria-current', 'page'); link.classList.add('active'); }
    if (link.target === '_blank') {
      const rel = new Set((link.rel || '').split(/\s+/).filter(Boolean));
      rel.add('noopener'); rel.add('noreferrer'); link.rel = [...rel].join(' ');
    }
  });

  const networkStatus = document.createElement('div');
  networkStatus.className = 'network-status'; networkStatus.setAttribute('role', 'status');
  networkStatus.setAttribute('aria-live', 'polite'); networkStatus.hidden = true;
  document.body.append(networkStatus);
  const updateNetworkStatus = () => {
    networkStatus.hidden = navigator.onLine;
    networkStatus.textContent = navigator.onLine ? 'اتصال اینترنت برقرار شد.' : 'اتصال اینترنت قطع شده؛ ممکن است فقط نسخه ذخیره‌شده صفحات عمومی در دسترس باشد.';
  };
  window.addEventListener('offline', updateNetworkStatus);
  window.addEventListener('online', updateNetworkStatus);
  updateNetworkStatus();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // The website remains usable when offline caching is unavailable.
      });
    }, { once: true });
  }
})();
