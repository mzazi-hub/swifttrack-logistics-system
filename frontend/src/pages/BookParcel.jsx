import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Package,
  ArrowLeft,
  MapPin,
  User,
  Phone,
} from "lucide-react";
import PhoneInput from "react-phone-number-input";
import { isValidPhoneNumber } from "libphonenumber-js";
import "react-phone-number-input/style.css";
import api from "../services/api";

function BookParcel() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    sender_name: "",
    sender_phone: "",
    receiver_name: "",
    receiver_phone: "",
    pickup_address: "",
    delivery_address: "",
    description: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isValidPhoneNumber(formData.sender_phone || "")) {
      setError("Please enter a valid sender phone number.");
      return;
    }

    if (!isValidPhoneNumber(formData.receiver_phone || "")) {
      setError("Please enter a valid receiver phone number.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/parcels/", formData);

      navigate("/dashboard", {
        state: {
          message: `Parcel booked successfully! Tracking number: ${response.data.parcel.tracking_number}`,
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Parcel booking failed. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card booking-card">
        <Link to="/" className="logo">
          Swift<span>Track</span>
        </Link>

        <h1>Book a Delivery</h1>

        <p className="auth-description">
          Provide the sender and receiver details to arrange your delivery.
        </p>

        <form onSubmit={handleSubmit}>
          <h3 className="form-section-title">Sender Information</h3>

          <label>Sender Name</label>
          <div className="input-group">
            <User size={18} />
            <input
              name="sender_name"
              placeholder="Enter sender's full name"
              value={formData.sender_name}
              onChange={handleChange}
              required
            />
          </div>

          <label>Sender Phone</label>
          <div className="input-group">
            <Phone size={18} />
            <PhoneInput
              international
              defaultCountry="KE"
              countryCallingCodeEditable={false}
              placeholder="Enter sender's phone number"
              value={formData.sender_phone}
              onChange={(value) =>
                setFormData({
                  ...formData,
                  sender_phone: value || "",
                })
              }
              className="phone-field"
              inputClassName="phone-number-input"
            />
          </div>

          <h3 className="form-section-title">Receiver Information</h3>

          <label>Receiver Name</label>
          <div className="input-group">
            <User size={18} />
            <input
              name="receiver_name"
              placeholder="Enter receiver's full name"
              value={formData.receiver_name}
              onChange={handleChange}
              required
            />
          </div>

          <label>Receiver Phone</label>
          <div className="input-group">
            <Phone size={18} />
            <PhoneInput
              international
              defaultCountry="KE"
              countryCallingCodeEditable={false}
              placeholder="Enter receiver's phone number"
              value={formData.receiver_phone}
              onChange={(value) =>
                setFormData({
                  ...formData,
                  receiver_phone: value || "",
                })
              }
              className="phone-field"
              inputClassName="phone-number-input"
            />
          </div>

          <h3 className="form-section-title">Delivery Details</h3>

          <label>Pickup Address</label>
          <div className="input-group">
            <MapPin size={18} />
            <input
              name="pickup_address"
              placeholder="Where should we collect the parcel?"
              value={formData.pickup_address}
              onChange={handleChange}
              required
            />
          </div>

          <label>Delivery Address</label>
          <div className="input-group">
            <MapPin size={18} />
            <input
              name="delivery_address"
              placeholder="Where should we deliver the parcel?"
              value={formData.delivery_address}
              onChange={handleChange}
              required
            />
          </div>

          <label>Parcel Description</label>
          <div className="input-group">
            <Package size={18} />
            <input
              name="description"
              placeholder="Describe the parcel"
              value={formData.description}
              onChange={handleChange}
              required
            />
          </div>

          <div className="booking-fee">
            <span>Estimated delivery fee</span>
            <strong>KSh 300</strong>
          </div>

          {error && <p className="form-error">{error}</p>}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? "Booking..." : "Confirm Booking"}
            <Package size={18} />
          </button>
        </form>

        <Link to="/dashboard" className="back-home">
          <ArrowLeft size={15} /> Back to dashboard
        </Link>
      </div>
    </div>
  );
}

export default BookParcel;