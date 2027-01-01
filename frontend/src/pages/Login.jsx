import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MessageCircle, AtSign, Lock, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "../App.css";

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({ username: "", password: "" });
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
      await login(form);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to login. Try again.");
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

        <h2>Welcome back!</h2>
        <p className="auth-subtitle">Your conversations are waiting.</p>

        {error && <div className="auth-error">{error}</div>}

        <label>Username</label>
<div className="auth-input">
  <AtSign size={19} />
  <input
    type="text"
    name="username"
    placeholder="Enter your username"
    value={form.username}
    onChange={handleChange}
    autoComplete="username"
    required
  />
</div>

        <label>Password</label>
        <div className="auth-input">
          <Lock size={19} />
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Enter your password"
            value={form.password}
            onChange={handleChange}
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
          {loading ? "Logging in..." : "Login"}
        </button>

        <p className="auth-switch">
  <Link to="/forgot-password">Forgot Password?</Link>
</p>

        <p className="auth-switch">
          Don't have an account? <Link to="/register">Create account</Link>
        </p>
      </form>
    </div>
  );
}

export default Login;