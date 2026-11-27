export interface Category { id: string; name: string; slug: string; description: string; productCount: number }
export interface Product {
  id: string; sku: string; name: string; brand: string; description: string;
  priceSatang: number; stock: number; inStock: boolean; imageUrl: string; specs: string[]; dataSource: 'owner-pdf' | 'fictional';
  category: { id: string; name: string; slug: string } | null;
}
export interface Promotion { id: string; title: string; alt: string; imageUrl: string; linkUrl: string; sortOrder: number }
export interface Suggestion { sku: string; name: string; brand: string; category: string; imageUrl: string }
export interface ProductPage { data: Product[]; meta: { page: number; limit: number; total: number; totalPages: number } }

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export const api = {
  categories: () => getJson<{ data: Category[] }>('/api/categories').then((r) => r.data),
  products: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') qs.set(k, String(v)); });
    return getJson<ProductPage>(`/api/products?${qs.toString()}`);
  },
  promotions: () => getJson<{ data: Promotion[] }>('/api/promotions').then((r) => r.data),
  suggest: (q: string, signal?: AbortSignal) => fetch(`/api/products/suggest?q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' }, signal })
    .then((r) => (r.ok ? r.json() as Promise<{ data: Suggestion[] }> : { data: [] })).then((r) => r.data),
  product: (idOrSku: string) => getJson<{ data: Product }>(`/api/products/${encodeURIComponent(idOrSku)}`).then((r) => r.data),
};

export const formatTHB = (satang: number) =>
  new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 0 }).format(satang / 100);


/* ---------- R05: cart, checkout, admin ---------- */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}

export async function request<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const isBinary = body instanceof Blob;
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(body !== undefined && !isBinary ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : isBinary ? body : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (json as { error?: { code?: string; message?: string; details?: unknown } }).error ?? {};
    throw new ApiError(res.status, e.code ?? 'ERROR', e.message ?? `Request failed (${res.status})`, e.details);
  }
  return json as T;
}

export interface CartLine { productId: string; sku: string; name: string; imageUrl: string; priceSatang: number; qty: number; stock: number; lineTotalSatang: number; available: boolean }
export interface CartView { items: CartLine[]; itemCount: number; subtotalSatang: number; hasProblems: boolean }
export interface OrderItem { sku: string; name: string; priceSatang: number; qty: number; lineTotalSatang: number }
export interface Order {
  orderNo: string; status: OrderStatus; createdAt: string; items: OrderItem[]; totalSatang: number; itemCount: number;
  customer: { name: string; email: string; phone: string }; shipping: { address: string; district: string; province: string; postalCode: string };
  statusHistory: { status: string; at: string }[]; isSimulated: boolean;
}
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'completed' | 'cancelled';
export const ORDER_STATUS_TH: Record<OrderStatus, string> = { pending: 'รอยืนยัน', confirmed: 'ยืนยันแล้ว', shipped: 'จัดส่งแล้ว', completed: 'สำเร็จ', cancelled: 'ยกเลิก' };

export const shopApi = {
  cart: () => request<{ data: CartView }>('GET', '/api/cart').then((r) => r.data),
  add: (productId: string, qty: number) => request<{ data: CartView }>('POST', '/api/cart/items', { productId, qty }).then((r) => r.data),
  setQty: (productId: string, qty: number) => request<{ data: CartView }>('PUT', `/api/cart/items/${productId}`, { qty }).then((r) => r.data),
  remove: (productId: string) => request<{ data: CartView }>('DELETE', `/api/cart/items/${productId}`).then((r) => r.data),
  checkout: (body: unknown) => request<{ data: Order; meta: { duplicate: boolean } }>('POST', '/api/checkout', body),
  order: (orderNo: string) => request<{ data: Order }>('GET', `/api/orders/${encodeURIComponent(orderNo)}`).then((r) => r.data),
};

/** UUID v4 that also works outside secure contexts (crypto.randomUUID needs https/localhost). */
export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
