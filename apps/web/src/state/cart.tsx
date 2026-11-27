import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { shopApi, type CartView } from '../api/client';

interface CartCtx { cart: CartView | null; refresh: () => Promise<void>; add: (id: string, qty: number) => Promise<CartView>; setQty: (id: string, qty: number) => Promise<CartView>; remove: (id: string) => Promise<CartView>; setCart: (c: CartView) => void }
const Ctx = createContext<CartCtx | null>(null);

/** Cart lives in MongoDB (server); this context only mirrors it so the navbar badge stays in sync. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartView | null>(null);
  const refresh = useCallback(async () => { setCart(await shopApi.cart()); }, []);
  useEffect(() => { refresh().catch(() => setCart(null)); }, [refresh]);
  const wrap = (fn: (id: string, qty: number) => Promise<CartView>) => async (id: string, qty: number) => { const c = await fn(id, qty); setCart(c); return c; };
  const value: CartCtx = {
    cart, refresh, setCart,
    add: wrap(shopApi.add), setQty: wrap(shopApi.setQty),
    remove: async (id) => { const c = await shopApi.remove(id); setCart(c); return c; },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart outside CartProvider');
  return c;
}
