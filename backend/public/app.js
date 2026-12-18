(() => {
  const API = '/api/v1';
  let accessToken = null;
  let mustChangePassword = false;
  const $ = (id) => document.getElementById(id);
  const notice = $('notice');

  function showNotice(message, type = 'success') {
    notice.textContent = message;
    notice.className = 'notice ' + type;
    notice.hidden = false;
  }
  function clearNotice() { notice.hidden = true; notice.textContent = ''; }
  async function request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    const response = await fetch(API + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = Array.isArray(data.message) ? data.message.join('، ') : (data.message || 'درخواست انجام نشد.');
      throw new Error(message);
    }
    return data;
  }
  function setBusy(form, busy) {
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = busy; button.dataset.original ||= button.textContent; button.textContent = busy ? 'لطفاً صبر کنید…' : button.dataset.original; }
  }
  function showLoggedIn(username, forcePasswordChange) {
    $('auth-view').hidden = true;
    $('account-view').hidden = false;
    $('account-summary').textContent = 'وارد شده با نام کاربری «' + username + '»';
    $('change-password-form').hidden = !forcePasswordChange;
    if (forcePasswordChange) showNotice('برای ادامه کار، ابتدا رمز اولیه را تغییر دهید.', 'error');
    else showNotice('با موفقیت وارد شدید.');
  }
  function logout() {
    accessToken = null;
    mustChangePassword = false;
    $('auth-view').hidden = false;
    $('account-view').hidden = true;
    $('profile-output').hidden = true;
    $('profile-output').textContent = '';
    $('login-form').reset();
    $('change-password-form').reset();
    clearNotice();
  }

  $('login-form').addEventListener('submit', async (event) => {
    event.preventDefault(); clearNotice();
    const form = event.currentTarget; setBusy(form, true);
    try {
      const result = await request('/auth/login', { method: 'POST', body: JSON.stringify({
        username: $('login-username').value.trim(), password: $('login-password').value
      }) });
      accessToken = result.accessToken;
      mustChangePassword = !!result.mustChangePassword;
      showLoggedIn($('login-username').value.trim(), mustChangePassword);
      $('login-password').value = '';
    } catch (error) { showNotice(error.message, 'error'); }
    finally { setBusy(form, false); }
  });

  $('provision-form').addEventListener('submit', async (event) => {
    event.preventDefault(); clearNotice();
    const form = event.currentTarget; setBusy(form, true);
    const keyInput = $('provision-key');
    try {
      const result = await request('/auth/provision', {
        method: 'POST',
        headers: { 'x-account-provisioning-key': keyInput.value },
        body: JSON.stringify({
          username: $('new-username').value.trim(),
          displayName: $('new-display-name').value.trim(),
          initialPassword: $('new-password').value,
          ...( $('new-phone').value.trim() ? { phone: $('new-phone').value.trim() } : {})
        })
      });
      form.reset();
      showNotice('حساب «' + result.user.username + '» ساخته شد. رمز اولیه را به‌صورت امن به کاربر تحویل دهید.');
    } catch (error) { showNotice(error.message, 'error'); }
    finally { keyInput.value = ''; $('new-password').value = ''; setBusy(form, false); }
  });

  $('change-password-form').addEventListener('submit', async (event) => {
    event.preventDefault(); clearNotice();
    const form = event.currentTarget; setBusy(form, true);
    try {
      await request('/auth/change-password', { method: 'POST', body: JSON.stringify({
        currentPassword: $('current-password').value,
        newPassword: $('next-password').value
      }) });
      form.reset(); accessToken = null; mustChangePassword = false;
      $('auth-view').hidden = false; $('account-view').hidden = true;
      showNotice('رمز عبور تغییر کرد. اکنون با رمز جدید وارد شوید.');
    } catch (error) { showNotice(error.message, 'error'); }
    finally { setBusy(form, false); }
  });

  $('profile-button').addEventListener('click', async () => {
    clearNotice();
    try {
      const profile = await request('/auth/me');
      $('profile-output').textContent = JSON.stringify(profile, null, 2);
      $('profile-output').hidden = false;
    } catch (error) { showNotice(error.message, 'error'); }
  });
  $('logout-button').addEventListener('click', async () => {
    try { if (accessToken) await request('/auth/logout', { method: 'POST' }); }
    catch (_) { /* Clear the local session even if the API is unavailable. */ }
    logout();
  });
})();
