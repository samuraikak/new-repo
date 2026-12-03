import { Link } from 'react-router-dom'

const included = [
  '7-week Expert Trader course',
  'Daily live coaching (Mon–Thu, 2 hours/session)',
  'Daily Live trading rooms with our instructors (as long as the stock market opens)',
  'Weekly coaching & performance reviews',
  'Private community platform to share trades, ideas, and results',
]

export default function Course() {
  return (
    <section className="course section" aria-label="Our Expert Trader Course">
      <div className="container">
        <span className="pill">Flagship Product</span>
        <h2 className="display">Our Expert Trader Course</h2>
        <p className="course__desc">
          A 1-year mentorship program built around daily guidance, live market experience, and a
          proven learning structure.
        </p>

        <p className="course__desc" style={{ marginBottom: 12 }}>
          The followings are included in our mentorship program:
        </p>
        <ul className="course__bullets">
          {included.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <div className="course__shot">
          <img
            src="/assets/TduBzNlWTQw4mCASeb7WrnsAw.png"
            alt="Stock Design preview of the Expert Trader Course"
            loading="lazy"
          />
          <div className="course__cta">
            <Link className="btn btn--ghost" to="/register">
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}