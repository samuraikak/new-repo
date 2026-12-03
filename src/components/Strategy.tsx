import { useState } from 'react'
import { Link } from 'react-router-dom'
import { strategySlides } from '../data'

export default function Strategy() {
  const [index, setIndex] = useState(2)
  const total = strategySlides.length

  const prev = () => setIndex((i) => (i - 1 + total) % total)
  const next = () => setIndex((i) => (i + 1) % total)

  return (
    <section className="strategy section" aria-label="One strategy for all markets">
      <div className="container">
        <h2 className="display section-heading">One Strategy for All Markets</h2>
        <p className="section-sub">
          Learn our proven approach that works in any market condition, backed by 25 years of
          experience.
        </p>

        <div className="coverflow" data-testid="coverflow">
          {strategySlides.map((src, i) => {
            const offset = i - index
            const visible = Math.abs(offset) <= 2
            const scale = 1 - 0.2 * Math.abs(offset)
            const x = offset * 40

            return (
              <div
                key={src}
                className={`coverflow__slide${offset === 0 ? ' is-center' : ''}${visible ? '' : ' is-off'}`}
                style={{
                  transform: `translate(-50%, -50%) translateX(${x}%) scale(${scale})`,
                  opacity: visible ? 1 : 0,
                  zIndex: 5 - Math.abs(offset),
                }}
                onClick={() => setIndex(i)}
                role="button"
                tabIndex={visible ? 0 : -1}
                aria-label={`Strategy slide ${i + 1}`}
              >
                <img src={src} alt={`Strategy slide ${i + 1}`} loading="lazy" />
              </div>
            )
          })}

          <button className="carousel__arrow" onClick={prev} aria-label="Previous slide">
            <img src="/assets/6tTbkXggWgQCAJ4DO2QEdXXmgM.svg" alt="" width={40} height={40} />
          </button>
          <button className="carousel__arrow" onClick={next} aria-label="Next slide">
            <img src="/assets/11KSGbIZoRSg4pjdnUoif6MKHI.svg" alt="" width={40} height={40} />
          </button>
        </div>

        <div className="strategy__cta">
          <Link className="btn btn--green" to="/events">
            Learn More
          </Link>
        </div>
      </div>
    </section>
  )
}