import { Link } from 'react-router-dom'

const modules = [
  { week: 'Week 1', title: 'Foundations & Market Mechanics', desc: 'How the market really works, order flow basics, and building your trading mindset.' },
  { week: 'Week 2', title: 'Reading the Tape', desc: 'Learn to read price action and volume with the exact setups we trade daily.' },
  { week: 'Week 3', title: 'Chart Setup & Key Levels', desc: 'Set up your charts, identify high-probability zones, and plan your trades properly.' },
  { week: 'Week 4', title: 'Entry, Exit & Risk Management', desc: 'Precise entries and exits with ironclad position sizing to protect your capital.' },
  { week: 'Week 5', title: 'Live Market Application', desc: 'Apply every lesson live in the trading room alongside our instructors.' },
  { week: 'Week 6', title: 'Psychology & Consistency', desc: 'Remove emotion from trading, build discipline, and stay consistent under pressure.' },
  { week: 'Week 7', title: 'Review & Coaching', desc: 'Graduation review, performance coaching, and your plan for trading independently.' },
]

export default function CoursePage() {
  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Expert Trader Course</h1>
            <p className="section-sub">
              A 1-year mentorship program built around daily guidance, live market experience, and a
              proven learning structure.
            </p>
          </div>
          <Link className="btn btn--green" to="/events">Join a Live Session</Link>
        </div>

        <div className="plans__grid course-grid">
          {modules.map((m) => (
            <div className="plans__card" key={m.week}>
              <span className="plans__badge course-module__badge">{m.week}</span>
              <h3 className="plans__name">{m.title}</h3>
              <p className="course-module__desc">{m.desc}</p>
            </div>
          ))}
        </div>

        <div className="overview__grid" style={{ marginTop: '32px' }}>
          <div className="overview__card">
            <h3>Daily live coaching</h3>
            <p>Mon–Thu, 2 hours/session, with weekly coaching & performance reviews.</p>
            <Link className="btn btn--green" to="/events">View Schedule</Link>
          </div>
          <div className="overview__card">
            <h3>Private community</h3>
            <p>Share trades, ideas, and results with members who are on the same journey.</p>
            <Link className="btn btn--green" to="/portfolio">See Portfolio</Link>
          </div>
        </div>
      </div>
    </section>
  )
}