import { events } from '../data'

export default function Events() {
  return (
    <section className="page section">
      <div className="container">
        <h1 className="display page__title">Events &amp; Live Sessions</h1>
        <p className="section-sub">
          Join us live — the strategy is learned at a screen, not on paper.
        </p>

        <div className="events__grid">
          {events.map((event) => (
            <article className="events__card" key={event.title}>
              <span className="pill">{event.date}</span>
              <h2 className="display">{event.title}</h2>
              <p>{event.description}</p>
              <span className="events__tag">{event.spots}</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}