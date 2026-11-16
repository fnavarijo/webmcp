"use client";

import * as Toast from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";

type ToastInput = {
  message: string;
  action?: { label: string; run: () => void };
};

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<(ToastInput & { id: number })[]>([]);
  const nextId = useRef(0);

  const show = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { ...toast, id }]);
  }, []);

  const dismiss = (id: number) => setToasts((current) => current.filter((t) => t.id !== id));

  return (
    <Toast.Provider duration={7000} swipeDirection="right">
      <ToastContext value={show}>{children}</ToastContext>
      {toasts.map((toast) => (
        <Toast.Root
          key={toast.id}
          onOpenChange={(open) => !open && dismiss(toast.id)}
          className="flex items-center gap-3 rounded-lg border border-line bg-panel py-2 pr-2 pl-4 text-sm text-ink shadow-lg"
        >
          <Toast.Title className="flex-1">{toast.message}</Toast.Title>
          {toast.action && (
            <Toast.Action altText={toast.action.label} asChild>
              <button
                type="button"
                onClick={toast.action.run}
                className="rounded-md px-2 py-1 font-medium text-accent-ink hover:bg-hover"
              >
                {toast.action.label}
              </button>
            </Toast.Action>
          )}
          <Toast.Close aria-label="Dismiss" className="rounded-md p-1 text-muted hover:bg-hover hover:text-ink">
            <X className="size-4" aria-hidden />
          </Toast.Close>
        </Toast.Root>
      ))}
      <Toast.Viewport className="fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 outline-none" />
    </Toast.Provider>
  );
}
