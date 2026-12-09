import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

import {
  Package,
  Truck,
  Clock,
  CheckCircle,
  Plus,
  Search,
  LogOut,
  MapPin,
  ArrowUpRight
} from "lucide-react";

import api from "../services/api";

function Dashboard() {
  const [parcels, setParcels] = useState([]);
  const [loadingParcels, setLoadingParcels] = useState(true);
  const [parcelError, setParcelError] = useState("");

  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "null");

  useEffect(() => {
    const fetchParcels = async () => {
      try {
        const response = await api.get("/parcels/");
        setParcels(response.data.parcels);
      } catch (error) {
        setParcelError(
          error.response?.data?.message || "Failed to load parcels."
        );
      } finally {
        setLoadingParcels(false);
      }
    };

    fetchParcels();
  }, []);

  const totalShipments = parcels.length;

  const inTransit = parcels.filter(
    (parcel) => parcel.status === "in_transit"
  ).length;

  const pending = parcels.filter(
    (parcel) => parcel.status === "pending"
  ).length;

  const delivered = parcels.filter(
    (parcel) => parcel.status === "delivered"
  ).length;

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="customer-layout">

      <aside className="customer-sidebar">
        <Link to="/" className="logo">
          Swift<span>Track</span>
        </Link>

        <div className="customer-nav-label">MENU</div>

        <nav className="customer-nav">
          <a href="#overview" className="customer-nav-link active">
            <Package size={19} />
            Overview
          </a>

          <a href="#shipments" className="customer-nav-link">
            <Truck size={19} />
            My Shipments
          </a>

          <Link to="/track" className="customer-nav-link">
            <Search size={19} />
            Track Parcel
          </Link>
        </nav>

        <div className="customer-sidebar-bottom">
          <div className="customer-profile">
            <div className="customer-avatar">
              {user?.full_name?.charAt(0).toUpperCase() || "C"}
            </div>

            <div>
              <strong>{user?.full_name || "Customer"}</strong>
              <span>Customer Account</span>
            </div>
          </div>

          <button className="customer-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="customer-main">

        <header className="customer-topbar">
          <div>
            <p className="customer-breadcrumb">Workspace / Overview</p>
            <h1>Customer Dashboard</h1>
            <p className="customer-welcome">
              Welcome back, {user?.full_name || "Customer"}.
              Here's what's happening with your deliveries.
            </p>
          </div>

          <Link to="/book" className="primary-button">
            <Plus size={18} />
            Book Delivery
          </Link>
        </header>

        <section className="customer-stats" id="overview">

          <div className="customer-stat-card">
            <div className="customer-stat-icon purple">
              <Package size={22} />
            </div>
            <p>Total Shipments</p>
            <h2>{totalShipments}</h2>
            <span>All your bookings</span>
          </div>

          <div className="customer-stat-card">
            <div className="customer-stat-icon blue">
              <Truck size={22} />
            </div>
            <p>In Transit</p>
            <h2>{inTransit}</h2>
            <span>Currently on the way</span>
          </div>

          <div className="customer-stat-card">
            <div className="customer-stat-icon orange">
              <Clock size={22} />
            </div>
            <p>Pending</p>
            <h2>{pending}</h2>
            <span>Awaiting collection</span>
          </div>

          <div className="customer-stat-card">
            <div className="customer-stat-icon green">
              <CheckCircle size={22} />
            </div>
            <p>Delivered</p>
            <h2>{delivered}</h2>
            <span>Successfully completed</span>
          </div>

        </section>

        <section className="customer-shipments" id="shipments">

          <div className="customer-section-heading">
            <div>
              <h2>Recent Shipments</h2>
              <p>View and manage your parcel deliveries.</p>
            </div>

            <Link to="/track" className="customer-track-link">
              Track a parcel
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="customer-table-wrapper">

            {loadingParcels ? (
              <p className="customer-message">
                Loading your shipments...
              </p>
            ) : parcelError ? (
              <p className="form-error">{parcelError}</p>
            ) : parcels.length === 0 ? (
              <div className="customer-empty">
                <Package size={38} />
                <h3>No shipments yet</h3>
                <p>You haven't booked any deliveries yet.</p>
                <Link to="/book" className="primary-button">
                  <Plus size={17} />
                  Book Your First Delivery
                </Link>
              </div>
            ) : (
              <table className="customer-table">
                <thead>
                  <tr>
                    <th>Tracking Number</th>
                    <th>Receiver</th>
                    <th>Delivery Address</th>
                    <th>Fee</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {parcels.map((parcel) => (
                    <tr key={parcel.id}>
                      <td className="customer-tracking-number">
                        {parcel.tracking_number}
                      </td>

                      <td>{parcel.receiver_name}</td>

                      <td>
                        <span className="customer-address">
                          <MapPin size={14} />
                          {parcel.delivery_address}
                        </span>
                      </td>

                      <td className="customer-fee">
                        KSh {parcel.delivery_fee}
                      </td>

                      <td>
                        <span className={`customer-status ${parcel.status}`}>
                          {parcel.status.replaceAll("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

          </div>
        </section>

        <footer className="customer-footer">
          SwiftTrack Logistics Dashboard
        </footer>

      </main>
    </div>
  );
}

export default Dashboard;