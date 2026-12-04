import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    const target = env.VITE_BACKEND_PROXY_TARGET || "http://localhost:8000";
    return {
        plugins: [react(), tailwindcss()],
        server: {
            host: "localhost",
            port: 5173,
            strictPort: true,
            proxy: {
                "/api": { target, changeOrigin: true, secure: false },
                "/sanctum": { target, changeOrigin: true, secure: false },
                "^/(login|logout|register)$": {
                    target,
                    changeOrigin: true,
                    secure: false,
                    bypass(req) {
                        if (req.method === "GET" || req.method === "HEAD") {
                            return "/index.html";
                        }
                    },
                },
            },
        },
        preview: { host: "localhost", port: 4173 },
    };
});
