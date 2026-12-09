import { Link } from "react-router-dom";
import { Package, Search, ArrowLeft } from "lucide-react";
import { useState } from "react";
import api from "../services/api";

function TrackParcel() {
    const [trackingNumber, setTrackingNumber] = useState("");
    const [parcel, setParcel] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [history,setHistory] = useState([])

    const handleSubmit = async (event) => {
        event.preventDefault();

        setParcel(null);
        setHistory([])
        setError("");

        const cleanedTrackingNumber = trackingNumber.trim();

        if (!cleanedTrackingNumber) {
        setError("Enter a tracking number.");
        return;
        }

        try {
        setLoading(true);

        const response = await api.get(
            `/parcels/track/${encodeURIComponent(cleanedTrackingNumber)}`
        );

        setParcel(response.data.parcel);
        setHistory(response.data.parcel.history ||[]);

       } catch (err) {
        setError(
            err.response?.data?.message || "Unable to find parcel."
        );
       } finally {
        setLoading(false);
        }
    };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="logo">
          Swift<span>Track</span>
        </Link>

        <h1>Track your parcel</h1>

        <p className="auth-description">
          Enter your tracking number below to check your delivery status.
        </p>

        <form onSubmit={handleSubmit}>
          <label>Tracking Number</label>

          <div className="input-group">
            <Package size={18} />
            <input
              type="text"
              placeholder="e.g. ST-20261207-ABC123"
              value={trackingNumber}
              onChange={(event)=>setTrackingNumber(event.target.value)}
            />
          </div>

          <button 
            type="submit"
            className="auth-button"
            disabled={loading}
           > 
            {loading ? "Searching..." : "Track Parcel"}
            <Search size={18}/>
          </button>

        </form>

        {error && <p className="form-error">{error}</p>}

        {parcel && (
        <div className="tracking-result">
            <h2>Parcel Found!</h2>

            <p>
            <strong>Tracking Number:</strong> {parcel.tracking_number}
            </p>

            <p>
            <strong>Status:</strong>{" "}
            <span className={`status-badge ${parcel.status}`}>
                {parcel.status.replace("_", " ")}
            </span>
            </p>

            <p>
            <strong>Booking Date:</strong>{" "}
            {new Date(parcel.created_at).toLocaleDateString()}
            </p>
            <div className="tracking-history">
                <h3>Delivery Journey</h3>

                {history.length === 0 ? (
                    <p>No delivery updates available yet.</p>
                ) : (
                    <div className="history-list">
                    {history.map((item, index) => (
                        <div className="history-item" key={item.id || index}>
                            <div className="history-dot"></div>

                            <div>
                                <h4>
                                    {item.status.replace("_", " ").toUpperCase()}
                                </h4>

                                <p>
                                    {new Date(item.created_at).toLocaleString()}
                                </p>

                                {item.location && (
                                    <p>Location: {item.location}</p>
                                )}

                                {item.note && (
                                    <p>{item.note}</p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
  )}
</div>
        </div>
        )}

        <Link to="/" className="back-home">
          <ArrowLeft size={15} /> Back to home
        </Link>
      </div>
    </div>
  );
}

export default TrackParcel;