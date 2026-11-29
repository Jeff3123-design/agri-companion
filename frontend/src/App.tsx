import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { OfflineBanner } from "@/components/OfflineBanner";
import { PermissionPrompt } from "@/components/PermissionPrompt";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { useEffect } from "react";
import { initializeNotifications } from "@/lib/notifications";
import { offlineStorage } from "@/lib/offline";
import { MarketingConsentBanner } from "@/components/MarketingConsentBanner";
import { initializeMarketingPixels, trackPageView } from "@/lib/marketing";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import Calendar from "./pages/Calendar";
import Progress from "./pages/Progress";
import PestCheck from "./pages/PestCheck";
import Weather from "./pages/Weather";
import Yield from "./pages/Yield";
import Settings from "./pages/Settings";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import Admin from "./pages/Admin";
import { supabase } from "@/integrations/supabase/client";

const queryClient = new QueryClient();

const AppContent = () => {
  const { showOfflineBanner } = useOfflineSync();
  const location = useLocation();

  useEffect(() => {
    // Initialize notifications system
    initializeNotifications();
    
    // Initialize offline storage
    offlineStorage.init().catch(console.error);
    
    // Initialize marketing pixels
    initializeMarketingPixels();
  }, []);

  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const logVisit = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const width = window.innerWidth;
      await supabase.from("page_visits").insert({
        user_id: session?.user.id ?? null,
        session_key: session?.access_token ? "authenticated" : crypto.randomUUID(),
        path: location.pathname + location.search,
        user_agent: navigator.userAgent,
        device_type: width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop",
      });

      if (session?.user.id) {
        await supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", session.user.id);
      }
    };
    logVisit().catch(() => undefined);
  }, [location.pathname, location.search]);

  return (
    <div className="min-h-screen flex flex-col">
      {showOfflineBanner && <OfflineBanner />}
      <PermissionPrompt />
      <Navigation />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/pest-check" element={<PestCheck />} />
          <Route path="/weather" element={<Weather />} />
          <Route path="/yield" element={<Yield />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <MarketingConsentBanner />
    </div>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
