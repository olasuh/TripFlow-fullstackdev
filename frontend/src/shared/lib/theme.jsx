import { useLayoutEffect } from "react";

/** Step 25.89: TripFlow uses a single light appearance, independent of device preferences. */
export function ThemeProvider({ children }) {
    useLayoutEffect(() => {
        document.documentElement.classList.remove("dark");
        document.documentElement.style.colorScheme = "light";
    }, []);
    return children;
}
