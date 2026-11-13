/**
 * Backend Configuration
 * 
 * Add your Python backend credentials here:
 * 
 * Expected endpoints:
 * - POST /weather (body: { latitude, longitude })
 * - POST /pest-disease/analyze (body: FormData with image file)
 * - POST /yield/predict (body: GatheredData object)
 */

import { Capacitor } from "@capacitor/core";

/**
 * Backend Configuration
 * 
 * Auto-detects Android environment:
 * - In Android emulator/device: defaults to http://10.0.2.2:8000 or custom stored IP
 * - In web browser: defaults to http://localhost:8000 or VITE_API_URL
 */

const getInitialApiUrl = (): string => {
  if (typeof window !== "undefined") {
    const savedUrl = localStorage.getItem("farmbuddy_backend_url");
    if (savedUrl) return savedUrl;
  }

  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  if (Capacitor.isNativePlatform()) {
    return "http://10.0.2.2:8000";
  }

  return "http://localhost:8000";
};

export const backendConfig = {
  get apiUrl() {
    return getInitialApiUrl();
  },
  apiKey: "0ee907c39b7944f7b15135759250412",
  setApiUrl: (newUrl: string) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("farmbuddy_backend_url", newUrl);
    }
  }
};