import { MarimbaApp } from "@/components/marimba/marimba-app";
import {
  MARIMBA_FAQS,
  MARIMBA_PAGE,
  MarimbaInfo,
} from "@/components/marimba/marimba-content";
import { FaqList } from "@/components/shared/faq-list";
import { JsonLd } from "@/components/shared/json-ld";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/seo/metadata";
import { webApplicationNode, websiteNode } from "@/seo/structured-data";

export const metadata = buildMetadata({
  title: siteConfig.seo.title,
  description: siteConfig.seo.description,
  path: "/",
});

export default function Home() {
  return (
    <>
      <section aria-labelledby="marimba-title" className="overflow-x-clip">
        <Container className="pt-5 pb-12 sm:pt-9">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wide text-primary-ink uppercase">
              Hecha en Costa Rica
            </p>
            <h1
              id="marimba-title"
              className="mt-1 text-3xl font-bold text-ink sm:text-5xl"
            >
              Marimba virtual
            </h1>
            <p className="mt-2 text-ink-muted sm:text-lg">
              Tocá gratis con los dedos, el mouse o las teclas de la A a la K.
            </p>
          </div>
          <div className="mt-6 sm:mt-9">
            <MarimbaApp />
          </div>
        </Container>
      </section>

      <Container className="pb-16 sm:pb-20">
        <MarimbaInfo />
        <Section title="Preguntas frecuentes" className="mt-16 max-w-narrow">
          <FaqList faqs={MARIMBA_FAQS} />
        </Section>
      </Container>

      <JsonLd
        nodes={[
          websiteNode(),
          webApplicationNode({
            path: "/",
            name: MARIMBA_PAGE.name,
            description: MARIMBA_PAGE.description,
            category: "MultimediaApplication",
          }),
        ]}
      />
    </>
  );
}
