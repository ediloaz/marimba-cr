import Link from "next/link";
import { BrandGlyph } from "@/components/shared/brand-glyph";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

/** Brand on the left, theme choice on the right. */
export function Header() {
  return (
    <header className="border-b border-line">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label={siteConfig.name}
          className="flex min-h-control min-w-0 items-center gap-2.5 rounded-md font-display text-lg font-bold tracking-tight text-ink"
        >
          <BrandGlyph className="size-8 shrink-0" />
          <span className="truncate sm:hidden">{siteConfig.shortName}</span>
          <span className="hidden truncate sm:inline">{siteConfig.name}</span>
        </Link>
        {siteConfig.features.themeToggle ? <ThemeToggle /> : null}
      </Container>
    </header>
  );
}
