'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import ClocktowerPopup from './ClocktowerPopup';

type Ask = (message: string) => Promise<boolean>;
const Context = createContext<Ask>(async () => false);
export const useClocktowerConfirm = () => useContext(Context);

export function ClocktowerConfirmProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const confirm = useCallback<Ask>((text) => {
    // A second click must not replace or duplicate the pending operation.
    if (pending.current) return Promise.resolve(false);
    return new Promise<boolean>(resolve => { pending.current = resolve; setMessage(text); });
  }, []);
  const settle = (answer: boolean) => {
    const resolve = pending.current;
    pending.current = null;
    setMessage(null);
    resolve?.(answer);
  };
  useEffect(() => () => { pending.current?.(false); pending.current = null; }, []);
  return <Context.Provider value={confirm}>{children}{message !== null && <ClocktowerPopup title="진행 확인" onClose={() => settle(false)}><p className="whitespace-pre-wrap leading-7">{message}</p><div className="mt-6 flex gap-3"><button className="rounded-xl border border-white/20 px-5 py-3" onClick={() => settle(false)}>취소</button><button className="rounded-xl bg-violet-400 px-5 py-3 font-bold text-zinc-950" onClick={() => settle(true)}>확인</button></div></ClocktowerPopup>}</Context.Provider>;
}
