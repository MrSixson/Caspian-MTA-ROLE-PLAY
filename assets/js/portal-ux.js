/* Caspian portal UX layer. Presentation and client-side validation only; RLS remains authoritative. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const counters = new WeakMap();
  const actionIds = ['sign-in','sign-up','create-ticket','send-ticket-reply','admin-sign-in','send-admin-reply','add-staff','upload-brand-logo'];
  const actionLabels = new WeakMap();

  function announceStatus(id) {
    const node = $(id);
    if (!node) return;
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    node.setAttribute('aria-atomic', 'true');
  }

  function addCounter(field) {
    if (!field.maxLength || field.maxLength < 1 || counters.has(field)) return;
    const counter = document.createElement('span');
    counter.className = 'field-counter';
    counter.id = field.id + '-counter';
    counter.setAttribute('aria-live', 'polite');
    counter.textContent = '0 / ' + field.maxLength;
    field.insertAdjacentElement('afterend', counter);
    field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), counter.id].filter(Boolean).join(' '));
    counters.set(field, counter);
    const update = () => {
      const length = field.value.length;
      counter.textContent = length.toLocaleString('fa-IR') + ' / ' + field.maxLength.toLocaleString('fa-IR');
      counter.classList.toggle('is-near-limit', length >= field.maxLength * .9);
      counter.classList.toggle('is-at-limit', length >= field.maxLength);
    };
    field.addEventListener('input', update);
    update();
  }

  function clearFieldError(field) {
    field.removeAttribute('aria-invalid');
    const error = $(field.id + '-error');
    if (error) error.remove();
  }

  function validateField(field) {
    clearFieldError(field);
    if (!field.willValidate || field.validity.valid) return true;
    field.setAttribute('aria-invalid', 'true');
    const message = document.createElement('span');
    message.className = 'field-error';
    message.id = field.id + '-error';
    message.textContent = field.validity.valueMissing ? 'تکمیل این فیلد الزامی است.' :
      field.validity.tooShort ? 'متن واردشده کوتاه‌تر از حد مجاز است.' :
      field.validity.tooLong ? 'متن واردشده از حداکثر طول مجاز بیشتر است.' :
      field.validity.typeMismatch ? 'قالب اطلاعات واردشده معتبر نیست.' : 'مقدار واردشده را بررسی کن.';
    field.insertAdjacentElement('afterend', message);
    field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), message.id].filter(Boolean).join(' '));
    return false;
  }

  function normalizeEmail(field) {
    if (field && field.type === 'email') field.value = field.value.trim().toLowerCase();
  }

  function setBusy(button) {
    if (button.dataset.pending === 'true') return;
    actionLabels.set(button, button.innerHTML);
    button.dataset.pending = 'true';
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML = '<span class="button-spinner" aria-hidden="true"></span> در حال انجام...';
    const release = () => {
      if (button.dataset.pending !== 'true') return;
      button.dataset.pending = 'false';
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.innerHTML = actionLabels.get(button) || 'انجام عملیات';
    };
    button._caspianRelease = release;
    window.setTimeout(release, 20000);
  }

  function releaseButtonsForStatus(statusId) {
    const linked = {
      'auth-status':['sign-in','sign-up'],
      'ticket-status':['create-ticket'],
      'reply-status':['send-ticket-reply'],
      'admin-status':['admin-sign-in'],
      'admin-reply-status':['send-admin-reply'],
      'staff-status':['add-staff'],
      'brand-logo-status':['upload-brand-logo']
    };
    (linked[statusId] || []).forEach((id) => {
      const button = $(id);
      if (button && button._caspianRelease) button._caspianRelease();
    });
  }

  function wire() {
    ['auth-status','ticket-status','reply-status','admin-status','admin-reply-status','staff-status','brand-logo-status'].forEach(announceStatus);
    document.querySelectorAll('input[maxlength],textarea[maxlength]').forEach(addCounter);

    ['email','admin-email'].forEach((id) => {
      const field = $(id);
      if (!field) return;
      field.addEventListener('blur', () => normalizeEmail(field));
      field.addEventListener('input', () => clearFieldError(field));
    });

    document.querySelectorAll('input,textarea,select').forEach((field) => {
      field.addEventListener('input', () => clearFieldError(field));
      field.addEventListener('change', () => clearFieldError(field));
    });

    ['password','admin-password'].forEach((id) => {
      const field = $(id);
      if (!field) return;
      field.addEventListener('keyup', (event) => {
        if (typeof event.getModifierState !== 'function') return;
        let hint = $(id + '-caps-warning');
        if (event.getModifierState('CapsLock')) {
          if (!hint) {
            hint = document.createElement('span');
            hint.id = id + '-caps-warning';
            hint.className = 'field-hint';
            hint.textContent = 'Caps Lock روشن است.';
            field.insertAdjacentElement('afterend', hint);
          }
        } else if (hint) hint.remove();
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing || event.shiftKey) return;
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;
      const map = {email:'sign-in',password:'sign-in','admin-email':'admin-sign-in','admin-password':'admin-sign-in'};
      const button = $(map[target.id]);
      if (button && !button.disabled) {
        event.preventDefault();
        button.click();
      }
    });

    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || !actionIds.includes(button.id) || button.disabled) return;
      const fields = button.id === 'sign-in' || button.id === 'sign-up' ? ['email','password'] :
        button.id === 'admin-sign-in' ? ['admin-email','admin-password'] :
        button.id === 'create-ticket' ? ['subject','message'] :
        button.id === 'send-ticket-reply' ? ['ticket-reply'] :
        button.id === 'send-admin-reply' ? ['admin-ticket-reply'] :
        button.id === 'add-staff' ? ['staff-name','staff-department','staff-avatar','staff-avatar-file','staff-bio','staff-order'] :
        button.id === 'upload-brand-logo' ? ['brand-logo-file'] : [];
      let valid = true;
      fields.forEach((id) => {
        const field = $(id);
        if (!field) return;
        if (field.type === 'email') normalizeEmail(field);
        if (field.id === 'brand-logo-file' && field.files?.[0] && (field.files[0].type !== 'image/png' || field.files[0].size > 5*1024*1024)) {
          field.setCustomValidity('فقط فایل PNG با حجم حداکثر ۵ مگابایت مجاز است.');
        } else if (field.id === 'staff-avatar' && field.value.trim() && !/^https:\/\//i.test(field.value.trim())) {
          field.setCustomValidity('لینک تصویر باید با HTTPS شروع شود.');
        } else if (field.id === 'staff-avatar-file' && field.files?.[0] && (!['image/png','image/jpeg','image/webp','image/avif'].includes(field.files[0].type) || field.files[0].size > 5*1024*1024)) {
          field.setCustomValidity('تصویر باید PNG، JPG، WEBP یا AVIF و حداکثر ۵ مگابایت باشد.');
        } else field.setCustomValidity('');
        if (!validateField(field)) valid = false;
      });
      if (!valid) {
        const first = fields.map($).find((field) => field && field.getAttribute('aria-invalid') === 'true');
        first?.focus();
        return;
      }
      setBusy(button);
    }, true);

    ['sign-out','admin-sign-out'].forEach((id) => {
      const button = $(id);
      button?.addEventListener('click', (event) => {
        if (!window.confirm('از حساب کاربری خارج شوی؟')) event.stopImmediatePropagation();
      }, true);
    });

    const observer = new MutationObserver((records) => {
      const changed = new Set();
      records.forEach((record) => {
        const node = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        const status = node?.closest?.('.status');
        if (status?.id) changed.add(status.id);
      });
      changed.forEach(releaseButtonsForStatus);
    });
    statusesObserver(observer);
  }

  function statusesObserver(observer) {
    ['auth-status','ticket-status','reply-status','admin-status','admin-reply-status','staff-status','brand-logo-status']
      .map($).filter(Boolean).forEach((node) => observer.observe(node, {childList:true,subtree:true,characterData:true}));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, {once:true});
  else wire();
})();
