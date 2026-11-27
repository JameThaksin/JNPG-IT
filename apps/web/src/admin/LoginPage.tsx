import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { LockIcon } from '../components/Icons';
import { useAdmin } from './auth';

export default function LoginPage() {
  const { user, ready, login } = useAdmin();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/admin';
  if (ready && user) return <Navigate to={from} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(username, password); navigate(from, { replace: true }); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'เข้าสู่ระบบไม่สำเร็จ'); setPassword(''); }
    finally { setBusy(false); }
  };
  return (
    <div className="admin-login">
      <form className="card p-4" onSubmit={submit} data-testid="admin-login-form">
        <div className="text-center mb-3"><img src="/brand/logo-nav.webp" alt="JNPG IT" className="admin-login-logo" width={640} height={402} /></div>
        <h1 className="h4 text-center mb-1"><LockIcon size={18} /> Admin Login</h1>
        <p className="small text-soft text-center mb-4">สำหรับผู้ดูแลระบบ JNPG IT เท่านั้น</p>
        <label className="form-label" htmlFor="admin-username">ชื่อผู้ใช้</label>
        <input id="admin-username" className="form-control mb-3" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        <label className="form-label" htmlFor="admin-password">รหัสผ่าน</label>
        <input id="admin-password" type="password" className="form-control mb-3" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <div className="alert alert-danger small py-2" role="alert" data-testid="login-error">{error}</div>}
        <button type="submit" className="btn btn-glow w-100" disabled={busy || !username || !password}>{busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</button>
      </form>
    </div>
  );
}
