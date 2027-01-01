import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MessageCircle, AtSign, Mail, Lock } from "lucide-react";
import API from "../services/api";
import "../App.css";

function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    username: "",
    email: "",
    otp: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const requestOtp = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await API.post("/auth/password-reset/request", {
        username: form.username,
        email: form.email,
      });

      setMessage(response.data.message);
      setStep(2);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to send OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await API.post("/auth/password-reset/confirm", {
        username: form.username,
        email: form.email,
        otp: form.otp,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      });

      setMessage(response.data.message);

      setTimeout(() => navigate("/login"), 1500);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to reset password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form
        className="auth-card"
        onSubmit={step === 1 ? requestOtp : resetPassword}
      >
        <div className="auth-brand">
          <MessageCircle size={30} />
          <h1>HEYCHAM</h1>
          <p>Chat. Connect. Repeat.</p>
        </div>

        <h2>Forgot Password?</h2>

        <p className="auth-subtitle">
          {step === 1
            ? "Enter your username and registered email."
            : "Enter your OTP and create a new password."}
        </p>

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-success">{message}</div>}

        {step === 1 ? (
          <>
            <label>Username</label>
            <div className="auth-input">
              <AtSign size={19} />
              <input
                name="username"
                placeholder="Enter your username"
                value={form.username}
                onChange={handleChange}
                required
              />
            </div>

            <label>Registered email</label>
            <div className="auth-input">
              <Mail size={19} />
              <input
                type="email"
                name="email"
                placeholder="Enter your registered email"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <button className="auth-submit" disabled={loading}>
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </>
        ) : (
          <>
            <label>6-digit OTP</label>
            <div className="auth-input">
              <Lock size={19} />
              <input
                name="otp"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter OTP"
                value={form.otp}
                onChange={handleChange}
                required
              />
            </div>

            <label>New password</label>
            <div className="auth-input">
              <Lock size={19} />
              <input
                type="password"
                name="newPassword"
                minLength={8}
                placeholder="Minimum 8 characters"
                value={form.newPassword}
                onChange={handleChange}
                required
              />
            </div>

            <label>Confirm password</label>
            <div className="auth-input">
              <Lock size={19} />
              <input
                type="password"
                name="confirmPassword"
                minLength={8}
                placeholder="Confirm new password"
                value={form.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            <button className="auth-submit" disabled={loading}>
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </>
        )}

        <p className="auth-switch">
          Remember your password? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}

export default ForgotPassword;