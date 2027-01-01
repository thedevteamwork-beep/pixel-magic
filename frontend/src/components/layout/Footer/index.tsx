import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { footerContent } from "@/components/layout/constants";
import { Accordion, AccordionItem } from "@/ui/Accordion";
import { Logo } from "../Logo";
import styles from "./main.module.css";

export function Footer() {
  const { tagline, columns, wordmark, copyright, credits, backToTop } = footerContent;
  return (
    <footer className={styles.footer}>
      <div className="page-container">
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo />
            <p>{tagline}</p>
          </div>
          <nav className={styles.columns} aria-label="Footer">
            {columns.map((column) => (
              <div key={column.title} className={styles.column}>
                <h2>{column.title}</h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link href={link.href}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className={styles.bottom}>
          <p>{copyright}</p>
          <Accordion className={styles.credits}>
            <AccordionItem
              eventKey="preview-credits"
              title={credits.title}
              variant="plain"
              className={styles.creditsItem}
            >
              <p>
                Curated sample photography and films from{" "}
                <a href={credits.source.href} target="_blank" rel="noopener noreferrer">
                  {credits.source.label}
                </a>{" "}
                by {credits.people}.
              </p>
            </AccordionItem>
          </Accordion>
          {/* "#top" scrolls to the top of any page, even one without an element of that id. */}
          <a href="#top" className={styles.toTop}>
            {backToTop}
            <ArrowUp size={13} aria-hidden="true" />
          </a>
        </div>

        <p className={styles.wordmark} aria-hidden="true">
          <span>{wordmark.title}</span>
          <em>{wordmark.accent}</em>
        </p>
      </div>
    </footer>
  );
}
