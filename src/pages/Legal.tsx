interface LegalSection {
  heading: string
  body: string
}

interface LegalDoc {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}

const docs: Record<string, LegalDoc> = {
  'general-disclaimer': {
    title: 'General Disclaimer',
    updated: 'Last updated: January 2026',
    intro:
      'Please read this disclaimer carefully before using this website or any of its products, services, or content.',
    sections: [
      {
        heading: 'Educational purposes only',
        body: 'All content provided by Stock Navigators is for educational and informational purposes only. Nothing on this website constitutes financial, investment, legal, or tax advice, nor does it constitute an offer, solicitation, or recommendation to buy or sell any security or engage in any trading strategy. Stock trading involves substantial risk and may not be suitable for every investor.',
      },
      {
        heading: 'No professional advice',
        body: 'The information presented is provided without any warranty or representation, express or implied, as to its accuracy, completeness, or suitability for any purpose. You should consult with a qualified financial professional before making any investment decision. Your continued use of this site or the products or information provided thereby shall indicate your consent and agreement to these terms.',
      },
      {
        heading: 'Risk of loss',
        body: 'You are solely responsible for your own trading decisions and for any results that arise from them. Never trade with money you cannot afford to lose. If you do not agree with any term or provision of these terms and conditions, please exit the site immediately.',
      },
      {
        heading: 'Third-party links',
        body: 'This website may contain links to third-party websites or resources. Stock Navigators has no control over, and assumes no responsibility for, the content, privacy policies, or practices of any third-party sites.',
      },
    ],
  },
  'member-agreement': {
    title: 'Member Agreement',
    updated: 'Last updated: January 2026',
    intro:
      'This Member Agreement governs your access to and use of the Stock Navigators membership program, community platform, and live services.',
    sections: [
      {
        heading: 'Acceptance of terms',
        body: 'By registering for an account and becoming a member, you agree to be bound by this Member Agreement, along with our Terms of Service, Privacy Policy, and Code of Conduct. If you do not agree, you should not create an account or continue using our services.',
      },
      {
        heading: 'Membership and access',
        body: 'Your membership grants you access to the course curriculum, live trading rooms, community features, and any other resources included in the tier you selected. Access is personal and non-transferable. Accounts may not be shared.',
      },
      {
        heading: 'Subscriptions and payments',
        body: 'Membership fees are billed according to the plan you select at signup. Payments are due in advance and are non-refundable unless otherwise required by applicable law. You are responsible for keeping your billing information current.',
      },
      {
        heading: 'Acceptable use',
        body: 'You agree not to copy, redistribute, resell, record, or share course content, trading-room sessions, or community materials outside the membership without our prior written consent. You agree not to harass, spam, or mislead other members.',
      },
      {
        heading: 'Termination',
        body: 'We may suspend or terminate your membership if you violate this Agreement or our Code of Conduct. You may cancel your membership at any time; such cancellation takes effect at the end of the current billing period.',
      },
    ],
  },
  'performance-disclosure': {
    title: 'Performance Disclosure',
    updated: 'Last updated: January 2026',
    intro:
      'Honest expectations matter. Please read this disclosure carefully before relying on any performance figures displayed on this website.',
    sections: [
      {
        heading: 'Past performance is not indicative of future results',
        body: 'Stock Navigators may express or utilize testimonials or descriptions of past performance, but such items are not indicative of future results or performance, or any representation, warranty, or guarantee that any result will be obtained by you. These results and performances are NOT TYPICAL.',
      },
      {
        heading: 'Results vary by individual',
        body: 'You should not expect to achieve the same or similar results or performance. Your results may differ materially from those expressed or utilized by Stock Navigators due to a number of factors, including market conditions, your experience level, your risk tolerance, and your adherence to the taught strategy.',
      },
      {
        heading: 'No guarantees',
        body: 'Trading involves risk of loss. There are no guarantees of profit, and individual results will vary. Please review the information contained in our Terms of Service and Disclaimers before you begin.',
      },
    ],
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    updated: 'Last updated: January 2026',
    intro:
      'Your privacy is important to us. This policy explains what information we collect, how we use it, and the choices you have.',
    sections: [
      {
        heading: 'Information we collect',
        body: 'We collect information you provide directly, such as your name, email address, and payment details when you register, subscribe, or contact us. We also collect limited technical information, such as your browser type and pages visited, to improve our site.',
      },
      {
        heading: 'How we use your information',
        body: 'We use your information to provide and improve our services, process payments, send emails you have requested (such as our daily market insights), and respond to your inquiries. We do not sell your personal information.',
      },
      {
        heading: 'Email communications',
        body: 'If you subscribe to our email list, we will send you periodic newsletters and insights. You may unsubscribe at any time using the link provided in every email.',
      },
      {
        heading: 'Data security',
        body: 'We take reasonable measures to protect your information from unauthorized access, alteration, or disclosure. However, no method of transmission over the internet is completely secure.',
      },
      {
        heading: 'Your rights',
        body: 'Depending on your jurisdiction, you may have the right to access, correct, or delete your personal information, or to object to certain processing. Contact us through our contact page to exercise these rights.',
      },
    ],
  },
  tos: {
    title: 'Terms of Service',
    updated: 'Last updated: January 2026',
    intro:
      'These Terms of Service govern your use of the Stock Navigators website and any related products, services, or content.',
    sections: [
      {
        heading: 'Use of the site',
        body: 'You agree to use this website only for lawful purposes and in a way that does not infringe the rights of, or restrict or inhibit the use and enjoyment of, this site by anyone else.',
      },
      {
        heading: 'Intellectual property',
        body: 'All content on this site, including but not limited to text, graphics, logos, images, and course materials, is the property of Stock Navigators or its licensors and is protected by intellectual property laws. You may not reproduce, distribute, or create derivative works from it without our prior written consent.',
      },
      {
        heading: 'Account responsibilities',
        body: 'You are responsible for maintaining the confidentiality of your account credentials and for all activity that occurs under your account. Notify us immediately of any unauthorized use.',
      },
      {
        heading: 'Limitation of liability',
        body: 'To the maximum extent permitted by law, Stock Navigators shall not be liable for any direct, indirect, incidental, consequential, or special damages arising out of or in connection with your use of this site or any content provided herein. This includes any loss of profits, data, or opportunities.',
      },
      {
        heading: 'Changes to these terms',
        body: 'We may update these Terms of Service from time to time. The latest version will always be posted on this page, and continued use of the site constitutes acceptance of the updated terms.',
      },
      {
        heading: 'Governing law',
        body: 'These terms are governed by the laws of the jurisdiction in which Stock Navigators operates, without regard to conflict of law principles.',
      },
    ],
  },
  coc: {
    title: 'Code of Conduct',
    updated: 'Last updated: January 2026',
    intro:
      'Our community is at the heart of everything we do. This Code of Conduct keeps it respectful, safe, and valuable for every member.',
    sections: [
      {
        heading: 'Be respectful',
        body: 'Treat every member with courtesy and respect. Disagreements about strategy or markets are healthy; personal attacks, harassment, and discrimination are not.',
      },
      {
        heading: 'No spam or self-promotion',
        body: 'Do not spam the community with unsolicited promotions, affiliate links, or unrelated content. Keep the conversation focused on trading and the community.',
      },
      {
        heading: 'No insider information',
        body: 'Do not share non-public information or engage in any activity that would violate securities laws. Trading on insider information is illegal.',
      },
      {
        heading: 'Share constructively',
        body: 'Share your trades, ideas, and results generously. When giving feedback, keep it constructive. When receiving feedback, stay open-minded.',
      },
      {
        heading: 'Report violations',
        body: 'If you see a violation of this Code of Conduct, report it to the team through the contact page. We will review reports promptly and take appropriate action, which may include removal from the community.',
      },
    ],
  },
}

export default function Legal({ page }: { page: string }) {
  const doc = docs[page]

  if (!doc) {
    return null
  }

  return (
    <section className="page section">
      <div className="container page__narrow">
        <h1 className="display page__title">{doc.title}</h1>
        <p className="page__updated">{doc.updated}</p>
        <p className="section-sub">{doc.intro}</p>

        <article className="page__body">
          {doc.sections.map((section) => (
            <div key={section.heading}>
              <h2>{section.heading}</h2>
              <p>{section.body}</p>
            </div>
          ))}
        </article>
      </div>
    </section>
  )
}