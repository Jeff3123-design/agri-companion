export type MarketingConsent = "accepted" | "declined";

export type MarketingEventName =
  | "PageView"
  | "ViewAuth"
  | "BeginSignup"
  | "CompleteRegistration"
  | "Login"
  | "ForgotPassword"
  | "ViewWeather"
  | "ViewPestCheck"
  | "ViewProgress"
  | "ViewYield"
  | "StartFarmCycle"
  | "CompleteFarmTask";

interface MarketingWindow extends Window {
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
}

const CONSENT_KEY = "farmbuddy_marketing_consent";

export const getMarketingConsent = (): MarketingConsent | null => {
  const value = localStorage.getItem(CONSENT_KEY);
  return value === "accepted" || value === "declined" ? value : null;
};

export const setMarketingConsent = (consent: MarketingConsent) => {
  localStorage.setItem(CONSENT_KEY, consent);
  if (consent === "accepted") initializeMarketingPixels();
};

const appendScript = (id: string, source: string) => {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = source;
  document.head.appendChild(script);
};

export const initializeMarketingPixels = () => {
  if (getMarketingConsent() !== "accepted") return;
  const marketingWindow = window as MarketingWindow;

  const metaPixelId = import.meta.env.VITE_META_PIXEL_ID as string | undefined;
  if (metaPixelId) {
    if (!marketingWindow.fbq) {
      const fbq = function (...args: unknown[]) {
        ((fbq as unknown as { q: unknown[] }).q ??= []).push(args);
      } as unknown as ((...args: unknown[]) => void) & { q: unknown[] };
      fbq.q = [];
      marketingWindow.fbq = fbq;
    }
    appendScript("meta-pixel-script", "https://connect.facebook.net/en_US/fbevents.js");
    marketingWindow.fbq?.("init", metaPixelId);
  }

  const googleTagId = import.meta.env.VITE_GOOGLE_TAG_ID as string | undefined;
  const ga4MeasurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined;
  const measurementId = ga4MeasurementId || googleTagId;

  if (measurementId) {
    appendScript("google-tag-script", `https://www.googletagmanager.com/gtag/js?id=${measurementId}`);
    marketingWindow.dataLayer = marketingWindow.dataLayer || [];
    marketingWindow.gtag = (...args: unknown[]) => marketingWindow.dataLayer?.push(args);
    marketingWindow.gtag("js", new Date());
    marketingWindow.gtag("config", measurementId, { anonymize_ip: true });
  }
};

export const trackMarketingEvent = (
  eventName: MarketingEventName,
  parameters: Record<string, string | number | boolean> = {},
) => {
  if (getMarketingConsent() !== "accepted") return;
  const marketingWindow = window as MarketingWindow;

  if (marketingWindow.fbq) {
    const metaEventName = ({
      CompleteRegistration: "CompleteRegistration",
      Login: "CompleteRegistration",
      ForgotPassword: "Contact",
      ViewWeather: "ViewContent",
      ViewPestCheck: "ViewContent",
      ViewProgress: "ViewContent",
      ViewYield: "ViewContent",
      StartFarmCycle: "Lead",
    } as Record<string, string>)[eventName] || eventName;

    marketingWindow.fbq("track", metaEventName, parameters);
  }

  if (marketingWindow.gtag) {
    const googleEventName = eventName === "CompleteRegistration"
      ? "sign_up"
      : eventName === "Login"
        ? "login"
        : eventName === "StartFarmCycle"
          ? "generate_lead"
          : eventName;
    marketingWindow.gtag("event", googleEventName, parameters);
  }
};

export const trackPageView = (path: string) => {
  if (getMarketingConsent() !== "accepted") return;
  const marketingWindow = window as MarketingWindow;
  marketingWindow.fbq?.("track", "PageView", { page_path: path });

  const ga4MeasurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined;
  const googleTagId = import.meta.env.VITE_GOOGLE_TAG_ID as string | undefined;
  const measurementId = ga4MeasurementId || googleTagId;
  marketingWindow.gtag?.("event", "page_view", {
    page_location: window.location.href,
    page_path: path,
    send_to: measurementId,
  });
};
