import type React from 'react';
import { useEffect, useRef, useState } from 'react';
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

export function PageHeader({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return (
    <div className="adm-page-head">
      <div><h1 className="admin-title">{title}</h1><p className="adm-sub">{sub}</p></div>
      {action && <div className="adm-page-action">{action}</div>}
    </div>
  );
}

/** Uploads to GridFS via POST /api/admin/images; validates type/size client-side too (server re-checks bytes). */
export const BANNER_RATIO = 3; // 3:1, recommended 1920×640
export const BANNER_REC = { w: 1920, h: 640 };

/** Shows the banner exactly as the storefront will (3:1 frame, object-fit: contain) plus the original size and warnings. Never crops or edits the file. */
export function BannerCheck({ url }: { url: string }) {
  const [dim, setDim] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => { setDim(null); }, [url]);
  const ratio = dim ? dim.w / dim.h : 0;
  const off = dim ? Math.abs(ratio - BANNER_RATIO) / BANNER_RATIO : 0;
  return (
    <div className="banner-check" data-testid="banner-check">
      <div className="small text-soft mb-1">ตัวอย่างบนหน้าร้าน (กรอบ 3:1 แสดงครบทั้งภาพ)</div>
      <div className="banner-frame banner-frame-admin"><img className="banner-image" src={url} alt="ตัวอย่างแบนเนอร์ 3:1" onLoad={(e) => setDim({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} data-testid="banner-preview" /></div>
      {dim && (
        <ul className="banner-meta small mt-2 mb-0" data-testid="banner-meta">
          <li>ขนาดต้นฉบับ <strong data-testid="banner-dims">{dim.w} × {dim.h} px</strong> · สัดส่วน {ratio.toFixed(2)}:1</li>
          {off > 0.05 ? <li className="warn" data-testid="banner-warn-ratio">สัดส่วนไม่ตรงมาตรฐาน 3:1 ภาพจะแสดงครบแต่มีขอบพื้นหลังด้านข้างหรือบน-ล่าง</li> : <li className="ok">สัดส่วนตรงมาตรฐาน 3:1</li>}
          {dim.w < BANNER_REC.w ? <li className="warn" data-testid="banner-warn-res">ความละเอียดต่ำกว่าที่แนะนำ ({BANNER_REC.w} × {BANNER_REC.h} px) อาจไม่คมบนจอใหญ่</li> : <li className="ok">ความละเอียดเพียงพอ</li>}
        </ul>
      )}
      <div className="small text-soft mt-1">แนะนำ {BANNER_REC.w} × {BANNER_REC.h} px (3:1) · ระบบไม่ crop หรือแก้ไขไฟล์ต้นฉบับ</div>
    </div>
  );
}

export function ImageUpload({ value, onChange, label = 'รูปภาพ', banner = false }: { value: { id: string | null; url: string }; onChange: (v: { id: string | null; url: string }) => void; label?: string; banner?: boolean }) {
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
      {banner && value.url && <BannerCheck url={value.url} />}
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
