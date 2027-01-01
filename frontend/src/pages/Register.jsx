import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MessageCircle,
  UserRound,
  AtSign,
  Mail,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "../App.css";

function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await register(form);
      navigate("/");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create account. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-brand">
          <MessageCircle size={30} />
          <h1>HEYCHAM</h1>
          <p>Chat. Connect. Repeat.</p>
        </div>

        <h2>Create your account</h2>
        <p className="auth-subtitle">Your people are waiting to meet you.</p>

        {error && <div className="auth-error">{error}</div>}

        <label>Full name</label>
        <div className="auth-input">
          <UserRound size={19} />
          <input
            name="name"
            placeholder="Your full name"
            value={form.name}
            onChange={handleChange}
            maxLength={60}
            required
          />
        </div>

        <label>Username</label>
        <div className="auth-input">
          <AtSign size={19} />
          <input
            name="username"
            placeholder="Choose a username"
            value={form.username}
            onChange={handleChange}
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_]+"
            required
          />
        </div>

        <label>Email address</label>
        <div className="auth-input">
          <Mail size={19} />
          <input
            type="email"
            name="email"
            placeholder="Your email address"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>

        <label>Password</label>
        <div className="auth-input">
          <Lock size={19} />
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Minimum 8 characters"
            value={form.password}
            onChange={handleChange}
            minLength={8}
            required
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>

        <button className="auth-submit" disabled={loading}>
          {loading ? "Creating account..." : "Create Account"}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}

export default Register;