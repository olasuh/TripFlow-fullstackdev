import { createContext, useCallback, useContext, useState, } from "react";
import { Toast } from "./Toast";
const ToastContext = createContext(null);
export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const notify = useCallback((message, tone = "info") => {
        setToasts((items) => [
            ...items.slice(-2),
            { id: Date.now() + Math.random(), message, tone },
        ]);
    }, []);
    const dismiss = useCallback((id) => setToasts((items) => items.filter((t) => t.id !== id)), []);
    return (<ToastContext.Provider value={{ notify }}>
      {children}
      <div aria-live="polite" aria-atomic="false" className="tripflow-toast-stack pointer-events-none fixed bottom-24 right-4 z-[120] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 lg:bottom-5">
        {toasts.map((item) => (<Toast key={item.id} item={item} dismiss={dismiss}/>))}
      </div>
    </ToastContext.Provider>);
}
export function useToast() {
    const context = useContext(ToastContext);
    if (!context)
        throw new Error("useToast must be used inside ToastProvider");
    return context;
}
