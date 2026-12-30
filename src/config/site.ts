/**
 * Identity of the site: the single source for metadata, footer, sitemap, robots, social images,
 * manifest and structured data. `pnpm run init:tool` rewrites the identity fields; edit the rest by hand.
 */

export interface FooterLink {
  readonly label: string;
  readonly href: string;
}

export interface SiteConfig {
  readonly name: string;
  readonly shortName: string;
  /** Kebab-case id, also the package name. */
  readonly slug: string;
  readonly description: string;
  /** Production origin: `https`, no trailing slash. */
  readonly url: string;
  /** BCP 47 tag, also the document language. */
  readonly locale: string;
  /** ISO 3166-1 alpha-2 code of the audience. */
  readonly country: string;
  readonly author: { readonly name: string; readonly url: string };
  readonly repositoryUrl: string;
  readonly seo: {
    readonly title: string;
    readonly description: string;
    /** Absolute path or URL of a fixed social image; the generated one is used when absent. */
    readonly ogImage?: string;
    /** Search engines index the site only when this is `true` and the build is a production deploy. */
    readonly indexing: boolean;
    readonly googleSiteVerification?: string;
  };
  readonly footerLinks: readonly FooterLink[];
  readonly features: {
    readonly themeToggle: boolean;
    readonly share: boolean;
  };
  readonly theme: {
    /** Mirrors `--primary` in `src/styles/theme.css`, for places that cannot read CSS (social images, manifest). */
    readonly primaryColor: string;
  };
}

export const siteConfig: SiteConfig = {
  name: "Marimba de bolsillo",
  shortName: "Marimba de bolsillo",
  slug: "marimba-cr",
  description:
    "Tocá una marimba virtual gratis desde el celular o la compu, grabá tu ritmo y compartilo por WhatsApp.",
  url: "https://marimba.ediloaz.com",
  locale: "es-CR",
  country: "CR",
  author: { name: "Edisson López", url: "https://ediloaz.com" },
  repositoryUrl: "https://github.com/ediloaz/marimba-cr",
  seo: {
    title: "Marimba virtual online | Tocá gratis desde tu celular",
    description:
      "Marimba virtual gratis: tocala con el teclado, el mouse o los dedos desde tu celular. Grabá tu ritmo y compartilo por WhatsApp. Hecha en Costa Rica.",
    indexing: false,
  },
  footerLinks: [{ label: "Más herramientas", href: "https://ediloaz.com" }],
  features: { themeToggle: true, share: true },
  theme: { primaryColor: "#b45309" },
};

/** Host of the production URL, e.g. `tool.example.com`. */
export const siteDomain = new URL(siteConfig.url).host;

/** Primary language subtag of the locale, e.g. `es`. */
export const siteLanguage = new Intl.Locale(siteConfig.locale).language;

/** Absolute URL of a site path, e.g. `absoluteUrl("/about")`. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, siteConfig.url).href;
}
