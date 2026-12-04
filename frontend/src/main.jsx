import { readLanguage } from "./shared/lib/i18n/language";
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { App } from "./app/App";
import "./index.css";

// Transitional Data Router: existing routes remain inside App.
const router = createBrowserRouter([{ path: "*", element: <App /> }]);

// Coastal Light Only, independent of legacy device or stored preferences.
document.documentElement.classList.remove("dark");
document.documentElement.style.colorScheme = "light";
document.documentElement.lang = readLanguage();
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
