import { useState } from "react";
import { Cookie, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getMarketingConsent, setMarketingConsent } from "@/lib/marketing";

export const MarketingConsentBanner = () => {
  const [visible, setVisible] = useState(getMarketingConsent() === null);

  const chooseConsent = (consent: "accepted" | "declined") => {
    setMarketingConsent(consent);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 left-3 right-3 z-[70] md:bottom-5 md:left-auto md:max-w-md">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-elevated">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Cookie className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Marketing privacy choices
            </div>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              Allow Farm Buddy to measure visits and app engagement for better support and relevant farm updates. You can change this choice in Settings.
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" className="rounded-xl" onClick={() => chooseConsent("accepted")}>Allow</Button>
              <Button size="sm" variant="outline" className="rounded-xl" onClick={() => chooseConsent("declined")}>Decline</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
