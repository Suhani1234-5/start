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

export function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = authStore((s) => s.setAuth);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password
      };
      const { data } = await api.post("/auth/register", payload);
      setAuth(data.data.user, data.data.accessToken);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Registration failed"));
    }
  };

  return (
    <AuthLayout title="Create your StartupOps account" footerText="Already have an account?" footerLink="Login" footerHref="/login">
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full p-2 rounded bg-slate-800 border border-slate-700" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="w-full p-2 rounded bg-slate-800 border border-slate-700" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="w-full p-2 rounded bg-slate-800 border border-slate-700" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="w-full rounded bg-blue-600 hover:bg-blue-500 py-2">Register</button>
      </form>
    </AuthLayout>
  );
}
