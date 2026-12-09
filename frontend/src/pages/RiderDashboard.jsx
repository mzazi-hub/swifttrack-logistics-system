import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Truck,
  Package,
  CheckCircle,
  Clock,
  LogOut,
  MapPin,
  Search,
  ArrowRight,
  User
} from "lucide-react";

import api from "../services/api";

function RiderDashboard() {
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingParcel, setUpdatingParcel] = useState(null);

  const navigate = useNavigate();

  const user = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  useEffect(() => {
    const fetchParcels = async () => {
      try {
        const response = await api.get("/rider/parcels");
        setParcels(response.data.parcels);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Failed to load assigned deliveries."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchParcels();
  }, []);

  const totalDeliveries = parcels.length;

  const pending = parcels.filter(
    (parcel) => parcel.status === "pending"
  ).length;

  const inTransit = parcels.filter(
    (parcel) =>
      parcel.status === "in_transit" ||
      parcel.status === "picked_up"
  ).length;

  const delivered = parcels.filter(
    (parcel) => parcel.status === "delivered"
  ).length;

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const handleStatusUpdate = async (parcelId, newStatus) => {
    setError("");
    setUpdatingParcel(parcelId);

    try {
      await api.patch(`/parcels/${parcelId}/status`, {
        status: newStatus,
      });

      setParcels((prev) =>
        prev.map((parcel) =>
          parcel.id === parcelId
            ? { ...parcel, status: newStatus }
            : parcel
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update delivery status."
      );
    } finally {
      setUpdatingParcel(null);
    }
  };

  const getNextAction = (parcel) => {
    if (parcel.status === "pending") {
      return {
        label: "Mark as Picked Up",
        nextStatus: "picked_up",
      };
    }

    if (parcel.status === "picked_up") {
      return {
        label: "Start Delivery",
        nextStatus: "in_transit",
      };
    }

    if (parcel.status === "in_transit") {
      return {
        label: "Mark as Delivered",
        nextStatus: "delivered",
      };
    }

    return null;
  };

  return (
    <div className="rider-layout">

      <aside className="rider-sidebar">
        <Link to="/" className="logo">
          Swift<span>Track</span>
        </Link>

        <div className="rider-nav-label">MENU</div>

        <nav className="rider-nav">
          <a href="#overview" className="rider-nav-link active">
            <Package size={19} />
            Overview
          </a>

          <a href="#deliveries" className="rider-nav-link">
            <Truck size={19} />
            My Deliveries
          </a>

          <Link to="/track" className="rider-nav-link">
            <Search size={19} />
            Track Parcel
          </Link>
        </nav>

        <div className="rider-sidebar-bottom">
          <div className="rider-profile">
            <div className="rider-avatar">
              {user?.full_name?.charAt(0).toUpperCase() || "R"}
            </div>

            <div>
              <strong>{user?.full_name || "Rider"}</strong>
              <span>Delivery Rider</span>
            </div>
          </div>

          <button className="rider-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="rider-main">

        <header className="rider-topbar">
          <div>
            <p className="rider-breadcrumb">Workspace / Overview</p>
            <h1>Rider Dashboard</h1>
            <p className="rider-welcome">
              Welcome back, {user?.full_name || "Rider"}.
              Here's your delivery activity.
            </p>
          </div>
        </header>

        <section className="rider-stats" id="overview">

          <div className="rider-stat-card">
            <div className="rider-stat-icon purple">
              <Package size={22} />
            </div>
            <p>Total Deliveries</p>
            <h2>{totalDeliveries}</h2>
            <span>All assigned parcels</span>
          </div>

          <div className="rider-stat-card">
            <div className="rider-stat-icon orange">
              <Clock size={22} />
            </div>
            <p>Pending</p>
            <h2>{pending}</h2>
            <span>Awaiting pickup</span>
          </div>

          <div className="rider-stat-card">
            <div className="rider-stat-icon blue">
              <Truck size={22} />
            </div>
            <p>In Progress</p>
            <h2>{inTransit}</h2>
            <span>Active deliveries</span>
          </div>

          <div className="rider-stat-card">
            <div className="rider-stat-icon green">
              <CheckCircle size={22} />
            </div>
            <p>Delivered</p>
            <h2>{delivered}</h2>
            <span>Successfully completed</span>
          </div>

        </section>

        <section className="rider-deliveries" id="deliveries">

          <div className="rider-section-heading">
            <div>
              <h2>My Deliveries</h2>
              <p>Manage your assigned parcel deliveries.</p>
            </div>

            <Link to="/track" className="rider-track-link">
              Track Parcel
              <ArrowRight size={17} />
            </Link>
          </div>

          {error && (
            <p className="form-error">{error}</p>
          )}

          {loading ? (
            <p className="rider-message">
              Loading your deliveries...
            </p>
          ) : parcels.length === 0 ? (
            <div className="rider-empty">
              <Truck size={40} />
              <h3>No assigned deliveries</h3>
              <p>
                New deliveries assigned to you will appear here.
              </p>
            </div>
          ) : (
            <div className="rider-parcel-list">
              {parcels.map((parcel) => {
                const action = getNextAction(parcel);

                return (
                  <div className="rider-parcel-card" key={parcel.id}>

                    <div className="rider-parcel-heading">
                      <div>
                        <span className="rider-card-label">
                          TRACKING NUMBER
                        </span>
                        <h3>{parcel.tracking_number}</h3>
                      </div>

                      <span className={`rider-status ${parcel.status}`}>
                        {parcel.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <div className="rider-route">

                      <div className="rider-route-point">
                        <div className="rider-route-icon pickup">
                          <Package size={17} />
                        </div>
                        <div>
                          <span>Pickup Location</span>
                          <p>{parcel.pickup_address}</p>
                        </div>
                      </div>

                      <div className="rider-route-point">
                        <div className="rider-route-icon destination">
                          <MapPin size={17} />
                        </div>
                        <div>
                          <span>Delivery Destination</span>
                          <p>{parcel.delivery_address}</p>
                        </div>
                      </div>

                    </div>

                    <div className="rider-parcel-footer">

                      <div className="rider-recipient">
                        <User size={16} />
                        Receiver: {parcel.receiver_name}
                      </div>

                      {action ? (
                        <button
                          className="rider-action-button"
                          disabled={updatingParcel === parcel.id}
                          onClick={() =>
                            handleStatusUpdate(
                              parcel.id,
                              action.nextStatus
                            )
                          }
                        >
                          {updatingParcel === parcel.id
                            ? "Updating..."
                            : action.label}
                        </button>
                      ) : (
                        <span className="rider-completed">
                          <CheckCircle size={16} />
                          Delivery Completed
                        </span>
                      )}

                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </section>

        <footer className="rider-footer">
          SwiftTrack Logistics Rider Portal
        </footer>

      </main>
    </div>
  );
}

export default RiderDashboard;