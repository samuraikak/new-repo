import { Link } from 'react-router-dom'

export default function Reviews() {
  return (
    <section className="reviews section" aria-label="Customer reviews">
      <div className="container">
        <div className="reviews__row">
          <div className="reviews__side">
            <img
              src="/assets/oPd2mUbXHdmLgW0ToPP9kYNFqQ.png"
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          </div>

          <div className="reviews__center">
            <p className="reviews__rating">4.7/5 Stars</p>
            <div className="reviews__logo">
              <img
                src="/assets/MG54v4xjm8ykPuMcYYt11Z3p6eM.png"
                alt="Stock Navigators on review platform"
                loading="lazy"
              />
            </div>
            <div className="reviews__stars">
              <img
                src="/assets/fadz6NscJMoI53KAL2Urpkcp2jc.png"
                alt="Four and a half out of five stars"
                loading="lazy"
              />
            </div>
            <p className="section-sub">Read how hundreds of customers reached financial freedom.</p>
            <Link className="btn btn--green" to="/success">
              View More Reviews
            </Link>
          </div>

          <div className="reviews__side">
            <img
              src="/assets/oi21sqjYQvxNcs2wZoOefinEspg.png"
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  )
}