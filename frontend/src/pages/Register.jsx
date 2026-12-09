import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Package,
  User,
  Mail,
  Lock,
  Phone,
  Truck,
  Eye,
  EyeOff,
  ShieldCheck
} from "lucide-react";

import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import {
  isValidPhoneNumber,
  parsePhoneNumber
} from "libphonenumber-js";

import api from "../services/api";
import { GoogleLogin } from "@react-oauth/google";

function Register() {
  const navigate = useNavigate();

  const [accountType, setAccountType] = useState("customer");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    password: "",
  });

  const [otp, setOtp] = useState("");
  const [verificationStep, setVerificationStep] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGoogleRegister = async (credentialResponse) => {
    setError("");
    setSuccess("");

    if (!isValidPhoneNumber(phone || "")) {
        setError("Please enter a valid phone number before continuing with Google.");
        return;
    }

    const parsedPhone = parsePhoneNumber(phone);

    if (!parsedPhone) {
        setError("Please enter a valid phone number.");
        return;
    }

    setLoading(true);

    try {
        const response = await api.post("/auth/google/register", {
        credential: credentialResponse.credential,
        phone: parsedPhone.nationalNumber,
        country_code: `+${parsedPhone.countryCallingCode}`,
        account_type: accountType,
        });

        navigate("/login", {
        state: {
            message: response.data.message,
        },
        });

    } catch (err) {
        setError(
        err.response?.data?.message ||
        "Google registration failed. Try again."
        );
    } finally {
        setLoading(false);
    }
    };
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  setError("");
  setSuccess("");

  if (!isValidPhoneNumber(phone || "")) {
    setError("Please enter a valid phone number for your selected country.");
    return;
  }

  const parsedPhone = parsePhoneNumber(phone);

  if (!parsedPhone) {
    setError("Please enter a valid phone number.");
    return;
  }

  setLoading(true);

  try {
    const response = await api.post("/auth/register", {
      ...formData,
      phone: parsedPhone.nationalNumber,
      country_code: `+${parsedPhone.countryCallingCode}`,
      account_type: accountType,
    });

    setVerificationStep(true);
    setSuccess(response.data.message);

  } catch (err) {
    if (
      err.response?.status === 409 &&
      err.response?.data?.message?.includes("already pending")
    ) {
      setVerificationStep(true);
      setSuccess(
        "A verification is already pending. Please request a new OTP."
      );
    } else {
      setError(
        err.response?.data?.message ||
        "Registration failed. Try again."
      );
    }

  } finally {
    setLoading(false);
  }
};

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/auth/verify-otp", {
        email: formData.email,
        otp,
      });

      navigate("/login", {
        state: {
          message: response.data.message,
        },
      });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "OTP verification failed. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
  setError("");
  setSuccess("");
  setLoading(true);

  try {
    const response = await api.post("/auth/resend-otp", {
      email: formData.email,
    });

    setOtp("");
    setSuccess(response.data.message);

  } catch (err) {
    console.error("RESEND OTP ERROR:", err.response?.status, err.response?.data || err.message);

    setError(
      `Resend failed (${err.response?.status || "Network error"}): ${
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message
      }`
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

        {!verificationStep ? (
          <>
            <h1>Create your account</h1>

            <p className="auth-description">
              Join SwiftTrack and get started.
            </p>

            <div className="account-type-selection">
              <label>Choose your account type</label>

              <div className="account-type-options">

                <button
                  type="button"
                  className={`account-type-card ${
                    accountType === "customer" ? "selected" : ""
                  }`}
                  onClick={() => setAccountType("customer")}
                >
                  <User size={25} />
                  <strong>Customer</strong>
                  <span>Book and track parcels</span>
                </button>

                <button
                  type="button"
                  className={`account-type-card ${
                    accountType === "rider" ? "selected" : ""
                  }`}
                  onClick={() => setAccountType("rider")}
                >
                  <Truck size={25} />
                  <strong>Rider</strong>
                  <span>Deliver parcels</span>
                </button>

              </div>

              {accountType === "rider" && (
                <p className="account-notice">
                  Your rider application will require administrator
                  approval before you can access the rider dashboard.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit}>

              <label>Full Name</label>
              <div className="input-group">
                <User size={18} />
                <input
                  name="full_name"
                  type="text"
                  placeholder="Enter your full name"
                  value={formData.full_name}
                  onChange={handleChange}
                  maxLength={100}
                  required
                />
              </div>

              <label>Email Address</label>
              <div className="input-group">
                <Mail size={18} />
                <input
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <label>Phone Number</label>
              <div className="input-group phone-input-group">
                <Phone size={18} />

                <PhoneInput
                  international
                  defaultCountry="KE"
                  countryCallingCodeEditable={false}
                  value={phone}
                  onChange={setPhone}
                  placeholder="Enter phone number"
                />
              </div>

              <label>Password</label>
              <div className="input-group">
                <Lock size={18} />

                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a strong password"
                  value={formData.password}
                  onChange={handleChange}
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <p className="password-hint">
                Use at least 8+ characters. Uppercase. Lowercase. Number. Symbol
              </p>

              {error && <p className="form-error">{error}</p>}

              {success && <p className="account-notice">{success}</p>}

              <button
                type="submit"
                className="auth-button"
                disabled={loading}
              >
                {loading
                  ? "Sending Verification Code..."
                  : "Continue to Email Verification"}

                <Package size={18} />
              </button>

            </form>
            <div className="auth-divider">
            <span>OR</span>
            </div>

            <div className="google-login">
            <GoogleLogin
                onSuccess={handleGoogleRegister}
                onError={() =>
                setError("Google sign-up was unsuccessful. Please try again.")
                }
                useOneTap={false}
                theme="outline"
                size="large"
                text="signup_with"
                shape="rectangular"
                width="100%"
            />
            </div>
          </>
        ) : (
          <>
            <ShieldCheck size={42} />

            <h1>Verify your email</h1>

            <p className="auth-description">
              We've sent a 6-digit verification code to:
              <strong> {formData.email}</strong>
            </p>

            <form onSubmit={handleVerifyOtp}>

              <label>Verification Code</label>

              <div className="input-group">
                <ShieldCheck size={18} />

                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  maxLength={6}
                  required
                />
              </div>

              <p className="password-hint">
                Your verification code expires after 5 minutes.
              </p>

              {error && <p className="form-error">{error}</p>}

              {success && <p className="account-notice">{success}</p>}

              <button
                type="submit"
                className="auth-button"
                disabled={loading}
              >
                {loading ? "Verifying..." : "Verify Email & Create Account"}
                <ShieldCheck size={18} />
              </button>

            </form>

            <button
              type="button"
              className="back-home"
              onClick={handleResendOtp}
              disabled={loading}
            >
              Resend verification code
            </button>

            <button
              type="button"
              className="back-home"
              onClick={() => {
                setVerificationStep(false);
                setOtp("");
                setError("");
                setSuccess("");
              }}
              disabled={loading}
            >
              Back to registration
            </button>
          </>
        )}

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>

        <Link to="/" className="back-home">
          Back to home
        </Link>

      </div>
    </div>
  );
}

export default Register;