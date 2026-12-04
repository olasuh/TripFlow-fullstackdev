import { useLanguage } from "./i18n/language";
import { useCallback, useEffect } from "react";
import { useBlocker } from "react-router";
const DEFAULT_MESSAGE = "Perubahan profil belum disimpan. Tinggalkan halaman ini?";
/**
 * Protects unsaved profile changes during:
 * - SPA navigation, including browser Back/Forward;
 * - refresh or tab closing;
 * - logout button clicks.
 *
 * Requires a React Router Data Router.
 */
export function useUnsavedChangesGuard(active, message = DEFAULT_MESSAGE) {
    const { t: tr } = useLanguage();
    const prompt = tr(message);
    const shouldBlock = useCallback(({ currentLocation, nextLocation, }) => active &&
        (currentLocation.pathname !== nextLocation.pathname ||
            currentLocation.search !== nextLocation.search ||
            currentLocation.hash !== nextLocation.hash), [active]);
    const blocker = useBlocker(shouldBlock);
    // Confirm internal navigation, including Back/Forward.
    useEffect(() => {
        if (blocker.state !== "blocked")
            return;
        if (window.confirm(prompt)) {
            blocker.proceed();
        }
        else {
            blocker.reset();
        }
    }, [blocker.state, blocker.proceed, blocker.reset, prompt]);
    useEffect(() => {
        if (!active)
            return;
        const beforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        // Logout is a button action, not a React Router Link.
        const confirmLogout = (event) => {
            if (event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey) {
                return;
            }
            if (!(event.target instanceof Element))
                return;
            const logoutButton = event.target.closest('[data-tripflow-leave="logout"]');
            if (!logoutButton)
                return;
            if (!window.confirm(prompt)) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        };
        window.addEventListener("beforeunload", beforeUnload);
        document.addEventListener("click", confirmLogout, true);
        return () => {
            window.removeEventListener("beforeunload", beforeUnload);
            document.removeEventListener("click", confirmLogout, true);
        };
    }, [active, prompt]);
}
