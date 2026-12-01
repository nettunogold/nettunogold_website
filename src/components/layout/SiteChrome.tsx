import { Header } from "./Header";
import { Footer } from "./Footer";
import { AgeGate } from "./AgeGate";

// Cornice del sito pubblico: intestazione, contenuto, piè di pagina e
// disclaimer 18+. La usano il layout delle pagine pubbliche e la pagina 404.
export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#contenuto"
        className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:m-4 focus:rounded-full focus:bg-gold focus:px-5 focus:py-2 focus:text-background"
      >
        Vai al contenuto
      </a>
      <Header />
      <main id="contenuto" className="flex-1 pt-[var(--header-h)]">
        {children}
      </main>
      <Footer />
      <AgeGate />
    </>
  );
}
