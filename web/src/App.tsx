import { FormEvent, useState } from 'react';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1').replace(/\/$/, '');

type Session = { accessToken: string; refreshToken: string; mustChangePassword: boolean };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function request(path: string, body: unknown, token?: string) {
    const response = await fetch(`${API}/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'ارتباط با سرور ناموفق بود.');
    return data;
  }

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const data = await request('login', { username, password });
      setSession(data);
      if (data.mustChangePassword) setMessage('برای ادامه، ابتدا رمز عبور خود را تغییر دهید.');
      else setPassword('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'خطا در ورود'); }
    finally { setBusy(false); }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    if (newPassword.length < 10) { setMessage('رمز جدید باید حداقل ۱۰ نویسه داشته باشد.'); setBusy(false); return; }
    try {
      await request('change-password', { currentPassword: password, newPassword }, session?.accessToken);
      setSession(null); setPassword(''); setNewPassword('');
      setMessage('رمز با موفقیت تغییر کرد. اکنون با رمز جدید وارد شوید.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'تغییر رمز انجام نشد.'); }
    finally { setBusy(false); }
  }

  function logout() { setSession(null); setUsername(''); setPassword(''); setNewPassword(''); setMessage('از حساب خارج شدید.'); }

  return <main className="shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">ک</span><span>کتاب‌شِیر<small>کتاب‌ها را به اشتراک بگذاریم</small></span></a><span className="top-note">نسخه آزمایشی وب</span></header>
    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">دنیای کتاب، نزدیک‌تر از همیشه</span><h1>هر کتاب، می‌تواند<br/><em>شروع یک دوستی</em> باشد.</h1><p>به کتاب‌شیر خوش آمدید؛ فضایی برای هدیه‌دادن، امانت‌دادن و پیدا کردن کتاب‌هایی که منتظر خوانده‌شدن هستند.</p><div className="features"><span>↗ هدیه کتاب</span><span>↗ امانت کتاب</span><span>↗ تبادل تجربه</span></div></div>
      <div className="auth-card">
        {!session ? <><div className="card-icon">✳</div><h2>ورود به حساب کاربری</h2><p className="muted">برای ادامه، اطلاعات حساب خود را وارد کنید.</p>
          <form onSubmit={login}><label htmlFor="username">نام کاربری</label><input id="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="نام کاربری خود را وارد کنید" required minLength={3}/>
            <label htmlFor="password">رمز عبور</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="رمز عبور" required minLength={10}/>
            <button disabled={busy}>{busy ? 'در حال بررسی…' : 'ورود به کتاب‌شیر'} <span>←</span></button></form>
          <div className="secure-note">ورود امن با نام کاربری و رمز عبور</div>
        </> : session.mustChangePassword ? <><div className="card-icon">⌑</div><h2>تغییر رمز عبور</h2><p className="muted">برای حفظ امنیت حساب، پیش از ادامه رمز اولیه را تغییر دهید.</p>
          <form onSubmit={changePassword}><label htmlFor="current">رمز فعلی</label><input id="current" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/>
            <label htmlFor="new">رمز جدید</label><input id="new" type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required minLength={10} placeholder="حداقل ۱۰ نویسه"/>
            <button disabled={busy}>{busy ? 'در حال ثبت…' : 'ثبت رمز جدید'} <span>←</span></button></form>
        </> : <><div className="card-icon">✓</div><h2>ورود موفق</h2><p className="muted">خوش آمدید، {username}.</p><div className="notice">احراز هویت با موفقیت انجام شد. بخش‌های اصلی کتاب‌شیر در مراحل بعدی به این پنل اضافه می‌شوند.</div><button onClick={logout}>خروج از حساب</button></>}
        {message && <div className="message" role="status">{message}</div>}
      </div>
    </section>
    <footer><span>کتاب‌شیر · نسخه توسعه</span><span>با مهر، برای دوستداران کتاب</span></footer>
  </main>;
}