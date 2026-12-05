import { Accordion, AccordionItem } from "@/ui/Accordion";
import { faq } from "../constants";
import styles from "./main.module.css";

/** Plain answers about credits, billing and plan changes. */
export function PricingFaq() {
  return (
    <section className={styles.faq} aria-labelledby="faq-heading">
      <h2 id="faq-heading" className={styles.faqTitle}>
        {faq.title}
      </h2>
      <Accordion className={styles.faqList}>
        {faq.items.map((item) => (
          <AccordionItem key={item.id} eventKey={item.id} title={item.question}>
            <p className={styles.faqAnswer}>{item.answer}</p>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
