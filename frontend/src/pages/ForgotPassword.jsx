import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Mail, ArrowLeft, ShieldCheck } from "lucide-react";
import api from "../services/api";

function ForgotPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(
    location.state?.email || ""
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/forgot-password", {
        email: email.trim()
      });

      navigate("/reset-password",{
        state: {
             email:email.trim().toLowerCase()
             }
      });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to send reset code. Please try again."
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

        <div className="reset-icon">
          <ShieldCheck size={32} />
        </div>

        <h1>Forgot Password?</h1>

        <p className="auth-description">
          Don't worry! Enter your registered email address
          and we'll send you a code to reset your password.
        </p>

        <form onSubmit={handleSubmit}>
          <label>Email Address</label>

          <div className="input-group">
            <Mail size={18} />

            <input
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {message && (
            <p className="form-success">{message}</p>
          )}

          {error && (
            <p className="form-error">{error}</p>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? "Sending Code..." : "Send Reset Code"}
          </button>
        </form>

        <Link to="/login" className="reset-back-link">
          <ArrowLeft size={16} />
          Back to Sign In
        </Link>

      </div>
    </div>
  );
}

export default ForgotPassword;