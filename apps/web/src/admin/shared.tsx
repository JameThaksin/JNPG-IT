import { useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { useAdmin } from './auth';

export const errText = (e: unknown) => (e instanceof ApiError ? (Array.isArray(e.details) && e.details.length ? `${e.message}: ${(e.details as { path: string; message: string }[]).map((d) => `${d.path} ${d.message}`).join(', ')}` : e.message) : 'เกิดข้อผิดพลาด');
export const thb = (satang: number) => new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 0 }).format(satang / 100);

/** Two-step confirmation inline (no browser dialog). */
export function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn btn-sm btn-outline-danger', testId }: { label: string; confirmLabel: string; onConfirm: () => Promise<void> | void; className?: string; testId?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className={className} onClick={() => setAsking(true)} data-testid={testId}>{label}</button>;
  return (
    <span className="d-inline-flex gap-1 align-items-center">
      <span className="small text-warning">{confirmLabel}</span>
      <button type="button" className="btn btn-sm btn-danger" onClick={async () => { await onConfirm(); setAsking(false); }} data-testid={testId ? `${testId}-yes` : undefined}>ยืนยัน</button>
      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setAsking(false)}>ยกเลิก</button>
    </span>
  );
}

/** Uploads to GridFS via POST /api/admin/images; validates type/size client-side too (server re-checks bytes). */
export function ImageUpload({ value, onChange, label = 'รูปภาพ' }: { value: { id: string | null; url: string }; onChange: (v: { id: string | null; url: string }) => void; label?: string }) {
  const { call } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    setErr('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setErr('รองรับเฉพาะ JPEG, PNG, WebP'); return; }
    if (file.size > 5 * 1024 * 1024) { setErr('ไฟล์ใหญ่เกิน 5 MB'); return; }
    setBusy(true);
    try {
      const r = await call<{ data: { id: string; url: string } }>('POST', '/api/admin/images', file, { 'Content-Type': file.type, 'X-Filename': encodeURIComponent(file.name).slice(0, 80) });
      onChange({ id: r.data.id, url: r.data.url });
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <div>
      <label className="form-label">{label}</label>
      <div className="upload-box">
        {value.url ? <img src={value.url} alt="ตัวอย่างรูป" data-testid="upload-preview" /> : <span className="text-soft small">ยังไม่มีรูป</span>}
      </div>
      <div className="d-flex gap-2 mt-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="form-control form-control-sm" onChange={(e) => pick(e.target.files?.[0])} disabled={busy} data-testid="upload-input" />
        {value.id && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onChange({ id: null, url: '' })}>เอาออก</button>}
      </div>
      {busy && <div className="small text-soft mt-1">กำลังอัปโหลดไปยัง GridFS…</div>}
      {err && <div className="small text-danger mt-1" role="alert">{err}</div>}
    </div>
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-3" aria-label="เปลี่ยนหน้า"><ul className="pagination pagination-sm">
      <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}><button className="page-link" onClick={() => onPage(page - 1)}>ก่อนหน้า</button></li>
      <li className="page-item disabled"><span className="page-link">{page} / {totalPages}</span></li>
      <li className={`page-item ${page >= totalPages ? 'disabled' : ''}`}><button className="page-link" onClick={() => onPage(page + 1)}>ถัดไป</button></li>
    </ul></nav>
  );
}
