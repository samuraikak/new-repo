import { Link } from 'react-router-dom'

export default function About() {
  return (
    <section className="page section">
      <div className="container page__narrow">
        <h1 className="display page__title">About Us</h1>
        <p className="section-sub">
          25 years of market experience, distilled into one strategy you can actually follow.
        </p>

        <article className="page__body">
          <h2>Who we are</h2>
          <p>
            Stock Navigators is a trading education community built on one core belief: you do not
            need a dozen complicated strategies to trade well. You need one proven approach, plenty
            of live practice, and people around you who have done it before.
          </p>
          <p>
            Our instructors have been navigating every kind of market condition for over two
            decades. Instead of keeping that experience to themselves, we built a mentorship
            program that puts it in your hands, day after day.
          </p>

          <h2>What we teach</h2>
          <p>
            A single, repeatable strategy that works the same way whether the market is trending,
            chopping, or crashing. You learn it in the classroom, watch it in live trading rooms,
            and practice it in a private community where members share trades, ideas, and results.
          </p>

          <h2>What our students achieve</h2>
          <p>
            Our students have funded evaluation accounts, replaced full-time incomes, and retired
            early. The results are not typical, but they are real — and you can read them on our{' '}
            <Link to="/success">Success Stories</Link> page.
          </p>

          <h2>Get started</h2>
          <p>
            Ready to see what one strategy can do for you?{' '}
            <Link to="/register">Create your account</Link>, join a{' '}
            <Link to="/events">live workshop</Link>, or reach out on our{' '}
            <Link to="/contact">contact page</Link>.
          </p>
        </article>
      </div>
    </section>
  )
}