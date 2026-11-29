import { SUGGESTED_DONATION_AMOUNT } from '../../../shared/donationLimits'

// Seeded from Docs/02UI_UX.md §9 and not extended with invented questions.
// Phase 4D: Q1 and Q2 now reflect the client's answers (what donations fund;
// registration status, using the facts on the About page).
export const FAQ_ITEMS = [
  {
    question: 'Where does the money go?',
    answer:
      'Mostly toward education for people who genuinely need it, and toward other essential needs when necessary.',
  },
  {
    question: 'Is this a registered charity?',
    answer:
      'Yes. Sacrifice 1 Pizza Welfare Trust is a registered non-profit organization for the welfare of society, Registration No. 316/2016, based in Chennai, Tamil Nadu.',
  },
  {
    question: 'Can I donate monthly?',
    answer: 'Yes. Set a monthly reminder and scan the QR again each month.',
  },
  {
    question: `Is ₹${SUGGESTED_DONATION_AMOUNT} enough?`,
    answer: 'Yes. Small, consistent contributions create lasting impact.',
  },
]
