import { SiteChrome } from "@/components/layout/SiteChrome";

// Pagine pubbliche del sito. La cartella "(site)" non compare negli indirizzi:
// serve solo a dare a queste pagine intestazione e piè di pagina, che il
// pannello /admin non ha.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteChrome>{children}</SiteChrome>;
}
