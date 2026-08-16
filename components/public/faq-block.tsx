import { JsonLd } from "./json-ld";

export type Faq = { question: string; answer: string };

// Renders an FAQ section and the matching FAQPage structured data. Google
// surfaces these as rich results for question-shaped queries, which is most of
// what people type about horoscopes ("koç ve terazi uyumlu mu").
export function FaqBlock({
  faqs,
  title = "Sık sorulan sorular",
}: Readonly<{ faqs: Faq[]; title?: string }>) {
  if (faqs.length === 0) return null;

  return (
    <section className="faq-block">
      <h2 className="section-title">{title}</h2>
      <div className="faq-list">
        {faqs.map((faq) => (
          <details key={faq.question} className="faq-item">
            <summary className="faq-item__q">{faq.question}</summary>
            <p className="faq-item__a">{faq.answer}</p>
          </details>
        ))}
      </div>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }}
      />
    </section>
  );
}
