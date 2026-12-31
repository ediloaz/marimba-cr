"use client";

import { MessageCircle } from "lucide-react";
import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/shared/copy-button";
import { ShareButton } from "@/components/shared/share-button";
import { Button, buttonClasses } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { siteConfig } from "@/config/site";
import { SHARE_TEXT, shareMessage, takeUrl } from "@/domain/share-code";
import type { Take } from "@/domain/take";
import { canUseWebShare, whatsappUrl } from "@/lib/share";

const noSubscription = () => () => undefined;
const readOrigin = () => window.location.origin;
const productionOrigin = () => siteConfig.url;
const noWebShare = () => false;

/** WhatsApp first, the system sheet where there is one, and the link to paste anywhere else. */
export function ShareActions({ take }: { take: Take }) {
  const origin = useSyncExternalStore(
    noSubscription,
    readOrigin,
    productionOrigin,
  );
  const webShare = useSyncExternalStore(
    noSubscription,
    canUseWebShare,
    noWebShare,
  );
  const empty = take.length === 0;
  const url = takeUrl(origin, take);

  return (
    <div
      role="group"
      aria-label="Compartir tu ritmo"
      className="flex flex-wrap items-center gap-2"
    >
      {empty ? (
        // Nothing to send yet: a disabled button, since a link without an address is not a link.
        <Button disabled className="share-whatsapp">
          <MessageCircle aria-hidden />
          Mandar por WhatsApp
        </Button>
      ) : (
        <a
          href={whatsappUrl(shareMessage(url))}
          target="_blank"
          rel="noopener noreferrer"
          className={cx(
            buttonClasses({ variant: "primary" }),
            "share-whatsapp",
          )}
        >
          <MessageCircle aria-hidden />
          Mandar por WhatsApp
        </a>
      )}
      {webShare ? (
        <ShareButton
          disabled={empty}
          label="Compartir"
          data={() => ({ title: siteConfig.name, text: SHARE_TEXT, url })}
        />
      ) : null}
      <CopyButton
        disabled={empty}
        label="Copiar enlace"
        copiedMessage="Enlace copiado. Pegalo donde querás."
        text={() => url}
      />
    </div>
  );
}
