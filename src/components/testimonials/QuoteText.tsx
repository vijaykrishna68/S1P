/**
 * A testimonial's words, verbatim, in typographic quotes. A blank line in the
 * data starts a new paragraph.
 */
export function QuoteText({
  quote,
  paragraphClassName,
}: {
  quote: string
  paragraphClassName?: string
}) {
  const paragraphs = quote.split('\n\n')
  return paragraphs.map((paragraph, i) => (
    <p key={i} className={paragraphClassName}>
      {i === 0 && '“'}
      {paragraph}
      {i === paragraphs.length - 1 && '”'}
    </p>
  ))
}
