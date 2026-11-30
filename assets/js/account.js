import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.95.3';

const $ = (id) => document.getElementById(id);
const cfg = window.CASPIAN_CONFIG || {};
const ready = Boolean(cfg.supabaseUrl && cfg.supabasePublishableKey);
const supabase = ready ? createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;

let mode = new URLSearchParams(location.search).get('mode') === 'recovery' ? 'recovery' : 'signin';
let busy = false;

const status = (message, kind = '') => {
  const node = $('auth-status');
  if (!node) return;
  node.textContent = message;
  node.className = 'auth-status ' + kind;
};
const ticketsUrl = () => new URL('tickets.html', location.href).href;
const recoveryUrl = () => new URL('account.html?mode=recovery', location.href).href;

function setMode(nextMode) {
  mode = nextMode;
  const recovery = mode === 'recovery';
  const signup = mode === 'signup';
  const tabs = document.querySelector('.auth-tabs');
  tabs.dataset.mode = mode;
  tabs.hidden = recovery;
  $('tab-signin').classList.toggle('is-active', mode === 'signin');
  $('tab-signup').classList.toggle('is-active', signup);
  $('tab-signin').setAttribute('aria-selected', String(mode === 'signin'));
  $('tab-signup').setAttribute('aria-selected', String(signup));
  $('confirm-field').hidden = !(signup || recovery);
  $('auth-confirm').required = signup || recovery;
  $('signin-options').hidden = signup || recovery;
  $('strength-track').hidden = !(signup || recovery);
  $('auth-title').textContent = recovery ? 'تنظیم رمز تازه' : signup ? 'ساخت حساب جدید' : 'ورود به حساب';
  $('auth-description').textContent = recovery ? 'یک رمز تازه و امن برای حسابت انتخاب کن.' : signup ? 'به جامعه کاسپین خوش آمدی؛ حساب خودت را بساز.' : 'برای ادامه مسیرت، وارد حساب کاربری شو.';
  $('submit-label').textContent = recovery ? 'ذخیره رمز جدید' : signup ? 'ساخت حساب کاسپین' : 'ورود به کاسپین';
  $('auth-password').autocomplete = signup || recovery ? 'new-password' : 'current-password';
  $('password-hint').textContent = recovery ? 'رمز تازه، حداقل ۸ کاراکتر' : signup ? 'حداقل ۸ کاراکتر' : 'حداقل ۸ کاراکتر';
  $('auth-confirm').placeholder = recovery ? 'رمز جدید را دوباره وارد کن' : 'رمز عبور را دوباره وارد کن';
  $('auth-password').value = '';
  $('auth-confirm').value = '';
  $('strength-label').textContent = '';
  $('strength-fill').style.width = '0%';
  status('');
}

function strength(value) {
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;
  return Math.min(score, 5);
}

function updateStrength() {
  const value = $('auth-password').value;
  const score = strength(value);
  const labels = ['','ضعیف','متوسط','قابل قبول','قوی','بسیار قوی'];
  $('strength-fill').style.width = (score * 20) + '%';
  $('strength-label').textContent = value ? 'قدرت رمز: ' + labels[score] : '';
  $('strength-fill').style.background = score <= 1 ? '#ef9292' : score <= 3 ? '#d9ad54' : '#8ed2aa';
}

function friendlyError(error) {
  const code = error?.code || '';
  const message = String(error?.message || '').toLowerCase();
  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) return 'ایمیل یا رمز عبور درست نیست.';
  if (code === 'email_not_confirmed') return 'ابتدا ایمیلت را تأیید کن و بعد وارد شو.';
  if (code === 'user_already_exists' || message.includes('already registered')) return 'این ایمیل قبلاً ثبت شده است؛ از بخش ورود استفاده کن.';
  if (code === 'weak_password' || message.includes('password should be')) return 'رمز عبور باید حداقل ۸ کاراکتر و قوی‌تر باشد.';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'درخواست‌ها بیش از حد تکرار شده‌اند؛ کمی بعد دوباره تلاش کن.';
  if (message.includes('fetch')) return 'ارتباط با سرویس برقرار نشد؛ اتصال اینترنت را بررسی کن.';
  return 'عملیات انجام نشد. اطلاعات را بررسی کن و دوباره تلاش کن.';
}

function setBusy(value) {
  busy = value;
  const button = $('auth-submit');
  button.disabled = value;
  button.setAttribute('aria-busy', String(value));
  $('submit-label').textContent = value ? 'در حال پردازش...' :
    mode === 'recovery' ? 'ذخیره رمز جدید' : mode === 'signup' ? 'ساخت حساب کاسپین' : 'ورود به کاسپین';
}

function showSession(email) {
  $('auth-form-wrap').hidden = true;
  $('auth-existing-session').hidden = false;
  $('session-email').textContent = email || 'حساب کاسپین';
}

function showForm() {
  $('auth-form-wrap').hidden = false;
  $('auth-existing-session').hidden = true;
}

async function submitAuth(event) {
  event.preventDefault();
  if (busy) return;
  if (!supabase) {
    status('اتصال به Supabase تنظیم نشده است. پیکربندی عمومی سایت را بررسی کن.', 'error');
    return;
  }
  const email = $('auth-email').value.trim().toLowerCase();
  const password = $('auth-password').value;
  const confirm = $('auth-confirm').value;
  $('auth-email-error').textContent = '';
  $('auth-password-error').textContent = '';
  $('auth-confirm-error').textContent = '';

  if (mode !== 'recovery' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    $('auth-email-error').textContent = 'یک آدرس ایمیل معتبر وارد کن.';
    $('auth-email').focus(); return;
  }
  if (password.length < 8 || password.length > 72) {
    $('auth-password-error').textContent = 'رمز عبور باید بین ۸ تا ۷۲ کاراکتر باشد.';
    $('auth-password').focus(); return;
  }
  if ((mode === 'signup' || mode === 'recovery') && password !== confirm) {
    $('auth-confirm-error').textContent = 'تکرار رمز عبور با رمز اصلی یکسان نیست.';
    $('auth-confirm').focus(); return;
  }

  setBusy(true);
  try {
    let result;
    if (mode === 'signup') {
      result = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: ticketsUrl() }
      });
      if (result.error) throw result.error;
      if (result.data?.session) {
        status('حساب ساخته شد؛ در حال انتقال به پنل بازیکن...', 'success');
        location.assign(ticketsUrl());
      } else {
        status('درخواست ساخت حساب ثبت شد. ایمیل تأیید را بررسی کن؛ ممکن است پوشه هرزنامه هم لازم باشد.', 'success');
      }
    } else if (mode === 'recovery') {
      result = await supabase.auth.updateUser({ password });
      if (result.error) throw result.error;
      await supabase.auth.signOut();
      setMode('signin');
      status('رمز عبور با موفقیت تغییر کرد. حالا با رمز جدید وارد شو.', 'success');
    } else {
      result = await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      status('ورود موفق بود؛ در حال انتقال...', 'success');
      location.assign(ticketsUrl());
    }
  } catch (error) {
    status(friendlyError(error), 'error');
  } finally {
    setBusy(false);
  }
}

async function sendRecovery() {
  if (!supabase) {
    status('اتصال به Supabase تنظیم نشده است.', 'error');
    return;
  }
  const email = $('auth-email').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    $('auth-email-error').textContent = 'ابتدا ایمیل حسابت را وارد کن.';
    $('auth-email').focus(); return;
  }
  const button = $('forgot-password');
  button.disabled = true;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: recoveryUrl() });
    if (error) throw error;
    status('اگر این ایمیل حساب فعالی داشته باشد، لینک بازیابی برایش ارسال می‌شود.', 'success');
  } catch (error) {
    status(friendlyError(error), 'error');
  } finally {
    button.disabled = false;
  }
}

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
});
$('auth-form').addEventListener('submit', submitAuth);
$('forgot-password').addEventListener('click', sendRecovery);
$('auth-password').addEventListener('input', updateStrength);
$('auth-confirm').addEventListener('input', () => {
  $('auth-confirm-error').textContent = '';
});
$('auth-email').addEventListener('input', () => {
  $('auth-email-error').textContent = '';
});
$('account-signout').addEventListener('click', async () => {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) status(friendlyError(error), 'error');
  showForm();
  setMode('signin');
});

if (!ready) {
  status('اتصال Supabase تنظیم نشده است؛ فایل تنظیمات عمومی را بررسی کن.', 'error');
} else {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      showForm();
      setMode('recovery');
    }
  });
  const { data, error } = await supabase.auth.getSession();
  if (!error && data?.session?.user && mode !== 'recovery') showSession(data.session.user.email);
  else {
    showForm();
    setMode(mode);
  }
}
