export interface Testimonial {
  /** Stable slug, used as the anchor on testimonials.html. Anonymous entries
   * have neutral ids (`supporter-1` ...). */
  id: string
  /** Paragraphs are separated by a blank line ("\n\n"). */
  quote: string
  attribution: string
}

/**
 * Real testimonials from the client's consent form, which is the source of truth
 * for both wording and naming. Quote text is verbatim as each person submitted it
 * (only outer whitespace trimmed): do not correct, restyle or shorten it.
 * Attributions follow each person's own display-name choice; people who chose
 * Anonymous are "Anonymous supporter", and their real names must not appear
 * anywhere in the repo. No emails, titles or roles are added: Dr Saravanan's
 * "Founder Trustee" wording stays inside the quote, not the attribution.
 */
export const TESTIMONIALS: Testimonial[] = [
  {
    id: 'muthu-s',
    quote: 'Transform community through Education',
    attribution: 'Muthu S.',
  },
  {
    id: 'venkat-r',
    quote: 'Give it to others before you spend',
    attribution: 'Venkat R.',
  },
  {
    id: 'supporter-1',
    quote: 'Creative thinking & Silent service',
    attribution: 'Anonymous supporter',
  },
  {
    id: 'vinoth-e',
    quote: '💯 % Self satisfaction',
    attribution: 'Vinoth E',
  },
  {
    id: 'sasikumar-r',
    quote:
      'Helping hands. Doing good for society by helping future generations to reach their academic qualification',
    attribution: 'Sasikumar R.',
  },
  {
    id: 'sukumar-gopalan',
    quote: 'Happy to be a part of helping the needy students for education',
    attribution: 'Sukumar Gopalan',
  },
  {
    id: 'supporter-2',
    quote:
      "Sacrifice One Pizza is a set of good hands that help one show one's brotherhood to unknown brothers. They are a constant reminder that life is meant to lived together and progress is something to be experienced as a society and not as an individual. They are doing God's work and being generous enough to join hands with those willing to do their meager bit.",
    attribution: 'Anonymous supporter',
  },
  {
    id: 'saravanan-g',
    quote:
      'Being the Founder Trustee and patron of this Trust, this is one of the most important and best service to the needy who need to educate and uplift in their lives. This Trust has opened doors to many beneficiaries over the decade. Proud to be one of the founder members of this Trust and see this Trust grows in strength and substance over the period of time.',
    attribution: 'Dr Saravanan G.',
  },
  {
    id: 'valluru-srinivasu',
    quote:
      'I feel truly elated and honoured to have been associated with S1P Trust for the past 10 years.\n\nIt has been a deeply satisfying experience to be part of an organisation that is committed to supporting deserving students and helping them continue their education and achieve their goals. Being able to contribute, in whatever small way, to such a meaningful cause gives me immense happiness and a sense of fulfilment.\n\nI sincerely appreciate the efforts and dedication of everyone associated with S1P Trust. I wish the Trust continued success in its noble mission and hope it reaches and supports many more deserving students in the years to come.\n\nI am proud and grateful to be a part of the S1P family.',
    attribution: 'Valluru Srinivasu',
  },
]

export const ANONYMOUS_ATTRIBUTION = 'Anonymous supporter'

/** Quotes under this length get the larger display size (the Voices wall, and the
 * homepage card on phones). Presentation only: wording is never shortened. */
export const SHORT_QUOTE_CHARS = 80
