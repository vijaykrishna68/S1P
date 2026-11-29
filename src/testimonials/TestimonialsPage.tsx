import { Header } from '../components/navigation/Header'
import { Footer } from '../components/layout/Footer'
import { Container } from '../components/ui/Container'
import { Button } from '../components/ui/Button'
import { ClosingBand } from '../components/ui/ClosingBand'
import { QuoteSticker } from '../components/testimonials/QuoteSticker'
import { QuoteText } from '../components/testimonials/QuoteText'
import { TESTIMONIALS } from '../components/testimonials/testimonialsData'
import { useHashTarget } from './useHashTarget'

/** Quotes under this length get the larger display size on the wall. */
const SHORT_QUOTE_CHARS = 80

const FEATURED = TESTIMONIALS.reduce((longest, t) =>
  t.quote.length > longest.quote.length ? t : longest,
)
const WALL = TESTIMONIALS.filter((t) => t !== FEATURED)
const SHORT_IDS = WALL.filter((t) => t.quote.length < SHORT_QUOTE_CHARS).map((t) => t.id)
const IDS = TESTIMONIALS.map((t) => t.id)

/**
 * The /testimonials.html entry: every testimonial in full, never truncated.
 * Reached only from the homepage testimonials card, so no navigation item points
 * here. No autoplay or carousel.
 */
export function TestimonialsPage() {
  const { highlighted, clearHighlight } = useHashTarget(IDS)
  const anchorProps = (id: string) => ({
    id,
    tabIndex: -1,
    'data-highlight': highlighted === id || undefined,
    onBlur: highlighted === id ? clearHighlight : undefined,
  })

  return (
    <>
      <Header />
      <main>
        <div id="scroll-sentinel" aria-hidden="true" style={{ height: 1 }} />

        <section className="pt-8 pb-12 md:pt-12 md:pb-16">
          <Container>
            <Button
              href="/#testimonials"
              variant="tertiary"
              size="sm"
              icon="arrow-left"
              className="-ml-5"
            >
              Back to home
            </Button>
            <div className="mt-8 flex flex-col-reverse items-start gap-8 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow uppercase text-ink-brand">In their own words</p>
                <h1 className="display-page mt-4 max-w-[14ch]">
                  Voices from our community
                </h1>
                <p className="body-lg mt-6 text-ink-2">
                  {TESTIMONIALS.length} supporters on why they give.
                </p>
              </div>
              <QuoteSticker size="lg" />
            </div>
          </Container>
        </section>

        <section aria-label="Featured testimonial" className="pb-12 md:pb-16">
          <Container>
            <article
              {...anchorProps(FEATURED.id)}
              className="scroll-mt-4 rounded-slab bg-story p-6 md:p-12"
            >
              <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
                <blockquote className="body-lg max-w-[68ch] space-y-5 lg:col-span-7">
                  <QuoteText quote={FEATURED.quote} />
                </blockquote>
                <div className="flex items-center gap-4 lg:col-span-5 lg:flex-col lg:items-start lg:self-start">
                  <QuoteSticker />
                  <p data-attribution className="heading-3">
                    {FEATURED.attribution}
                  </p>
                </div>
              </div>
            </article>
          </Container>
        </section>

        <section aria-label="More testimonials" className="pb-16 md:pb-24">
          <Container>
            {/* CSS columns: the data order reads down each column. */}
            <div className="gap-6 md:columns-2 lg:columns-3">
              {WALL.map((testimonial) => {
                const shortIndex = SHORT_IDS.indexOf(testimonial.id)
                const isShort = shortIndex !== -1
                return (
                  <article
                    key={testimonial.id}
                    {...anchorProps(testimonial.id)}
                    className={`mb-6 scroll-mt-4 break-inside-avoid rounded-card border-2 border-line p-6 ${
                      isShort && shortIndex % 2 === 0
                        ? 'bg-highlight-soft'
                        : 'bg-elevated'
                    }`}
                  >
                    <blockquote
                      className={
                        isShort
                          ? 'font-display text-2xl font-semibold leading-snug'
                          : 'body space-y-4'
                      }
                    >
                      <QuoteText quote={testimonial.quote} />
                    </blockquote>
                    <p data-attribution className="mt-4 text-[15px] font-bold text-ink-2">
                      {testimonial.attribution}
                    </p>
                  </article>
                )
              })}
            </div>
          </Container>
        </section>

        <ClosingBand
          heading="Add your slice"
          action={
            <div className="flex flex-wrap gap-4">
              <Button href="/#donate">Contribute now</Button>
              <Button href="/" variant="secondary">
                Back to home
              </Button>
            </div>
          }
        />
      </main>
      <Footer />
    </>
  )
}
