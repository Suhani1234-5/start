import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { authStore } from "../store/authStore";
import { AuthLayout } from "./AuthShared";

function getApiErrorMessage(err, fallback) {
  const details = err.response?.data?.error?.details?.fieldErrors;
  if (details && typeof details === "object") {
    const first = Object.values(details).find((value) => Array.isArray(value) && value.length > 0);
    if (first) return first[0];
  }
  return err.response?.data?.error?.message || fallback;
}

export function LoginPage() {
  const navigate = useNavigate();
  const setAuth = authStore((s) => s.setAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/auth/login", { email: email.trim(), password });
      setAuth(data.data.user, data.data.accessToken);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Login failed"));
    }
  };

  return (
    <AuthLayout title="Sign in to StartupOps" footerText="No account?" footerLink="Register" footerHref="/register">
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full p-2 rounded bg-slate-800 border border-slate-700" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full p-2 rounded bg-slate-800 border border-slate-700" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="w-full rounded bg-blue-600 hover:bg-blue-500 py-2">Login</button>
      </form>
    </AuthLayout>
  );
}
