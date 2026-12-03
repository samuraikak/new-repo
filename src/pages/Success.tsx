import { testimonials } from '../data'

export default function Success() {
  return (
    <section className="page section">
      <div className="container">
        <h1 className="display page__title">Our Students&rsquo; Stories</h1>
        <p className="section-sub">
          Read how hundreds of customers reached financial freedom with the Stock Navigators
          strategy.
        </p>

        <div className="success__grid">
          {testimonials.map((t) => (
            <article className="success__card" key={t.name}>
              <div className="success__avatar">
                <img src={t.image} alt={`${t.name} portrait`} width={1800} height={1202} />
              </div>
              <h2>{t.headline}</h2>
              <p>{t.quote}</p>
              <p className="success__name">{t.name}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}