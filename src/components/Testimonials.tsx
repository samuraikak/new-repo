import { useState } from 'react'
import { testimonials } from '../data'

export default function Testimonials() {
  const [index, setIndex] = useState(0)
  const total = testimonials.length
  const current = testimonials[index]

  const prev = () => setIndex((i) => (i - 1 + total) % total)
  const next = () => setIndex((i) => (i + 1) % total)

  return (
    <section className="testimonials section" aria-label="Customer testimonials">
      <div className="container">
        <h2 className="display section-heading">What Our Top Students Say</h2>

        <div className="carousel" data-testid="testimonials-carousel">
          <div className="testimonial-card" key={index}>
            <div className="testimonial-card__avatar">
              <img src={current.image} alt={`${current.name} portrait`} width={1800} height={1202} />
            </div>
            <h3>{current.headline}</h3>
            <p>{current.quote}</p>
            <p className="testimonial-card__name">{current.name}</p>
          </div>

          <div className="carousel__controls">
            <button className="carousel__arrow" onClick={prev} aria-label="Previous testimonial">
              <img src="/assets/6tTbkXggWgQCAJ4DO2QEdXXmgM.svg" alt="" width={40} height={40} />
            </button>
            <div className="carousel__pips" role="tablist" aria-label="Testimonial position">
              {testimonials.map((t, i) => (
                <button
                  key={t.name}
                  className={`carousel__pip${i === index ? ' is-active' : ''}`}
                  onClick={() => setIndex(i)}
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Go to testimonial ${i + 1}`}
                />
              ))}
            </div>
            <button className="carousel__arrow" onClick={next} aria-label="Next testimonial">
              <img src="/assets/11KSGbIZoRSg4pjdnUoif6MKHI.svg" alt="" width={40} height={40} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}