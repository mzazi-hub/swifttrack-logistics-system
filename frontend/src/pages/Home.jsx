import { Link } from "react-router-dom";
import { Package, Truck, MapPin, ShieldCheck, ArrowRight } from "lucide-react";

function Home() {
  return (
    <div className="home-page">
      <nav className="navbar">
        <Link to="/" className="logo">
          Swift<span>Track</span>
        </Link>

        <div className="nav-links">
          <Link to="/">Home</Link>
          <Link to="/track">Track Parcel</Link>
          <Link to="/login">Login</Link>
          <Link to="/register" className="nav-button">
            Get Started
          </Link>
        </div>
      </nav>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow">
              SMART LOGISTICS, SIMPLIFIED
            </span>

            <h1>
              Delivering your world,
              <span> one parcel at a time.</span>
            </h1>

            <p>
              Book deliveries, track shipments in real time
              and manage your parcels with one reliable
              logistics platform.
            </p>

            <div className="hero-buttons">
              <Link to="/register" className="primary-button">
                Book a Delivery <ArrowRight size={18} />
              </Link>

              <Link to="/track" className="secondary-button">
                Track a Parcel
              </Link>
            </div>

            <div className="hero-stats">
              <div>
                <h3>24/7</h3>
                <p>Parcel tracking</p>
              </div>

              <div>
                <h3>Secure</h3>
                <p>Delivery management</p>
              </div>

              <div>
                <h3>Fast</h3>
                <p>Delivery updates</p>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="tracking-card">
              <div className="tracking-heading">
                <Package size={25} />
                <span>Delivery overview</span>
              </div>

              <div className="delivery-map">
                <div className="map-pin">
                  <MapPin size={32} />
                </div>

                <div className="map-line"></div>

                <div className="delivery-truck">
                  <Truck size={34} />
                </div>
              </div>

              <div className="delivery-info">
                <div>
                  <span>Shipment status</span>
                  <h3>On its way</h3>
                </div>

                <span className="status-badge">
                  In Transit
                </span>
              </div>

              <div className="tracking-footer">
                <ShieldCheck size={18} />
                Your deliveries, managed securely
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Home;