export interface Testimonial {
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
    quote: 'Transform community through Education',
    attribution: 'Muthu S.',
  },
  {
    quote: 'Give it to others before you spend',
    attribution: 'Venkat R.',
  },
  {
    quote: 'Creative thinking & Silent service',
    attribution: 'Anonymous supporter',
  },
  {
    quote: '💯 % Self satisfaction',
    attribution: 'Vinoth E',
  },
  {
    quote:
      'Helping hands. Doing good for society by helping future generations to reach their academic qualification',
    attribution: 'Sasikumar R.',
  },
  {
    quote: 'Happy to be a part of helping the needy students for education',
    attribution: 'Sukumar Gopalan',
  },
  {
    quote:
      "Sacrifice One Pizza is a set of good hands that help one show one's brotherhood to unknown brothers. They are a constant reminder that life is meant to lived together and progress is something to be experienced as a society and not as an individual. They are doing God's work and being generous enough to join hands with those willing to do their meager bit.",
    attribution: 'Anonymous supporter',
  },
  {
    quote:
      'Being the Founder Trustee and patron of this Trust, this is one of the most important and best service to the needy who need to educate and uplift in their lives. This Trust has opened doors to many beneficiaries over the decade. Proud to be one of the founder members of this Trust and see this Trust grows in strength and substance over the period of time.',
    attribution: 'Dr Saravanan G.',
  },
  {
    quote:
      'I feel truly elated and honoured to have been associated with S1P Trust for the past 10 years.\n\nIt has been a deeply satisfying experience to be part of an organisation that is committed to supporting deserving students and helping them continue their education and achieve their goals. Being able to contribute, in whatever small way, to such a meaningful cause gives me immense happiness and a sense of fulfilment.\n\nI sincerely appreciate the efforts and dedication of everyone associated with S1P Trust. I wish the Trust continued success in its noble mission and hope it reaches and supports many more deserving students in the years to come.\n\nI am proud and grateful to be a part of the S1P family.',
    attribution: 'Valluru Srinivasu',
  },
]
