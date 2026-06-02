import { Link } from "react-router-dom";

export function AuthLayout({ title, children, footerText, footerLink, footerHref }) {
  return (
    <div className="min-h-screen grid place-items-center bg-slate-950 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <h1 className="text-2xl font-semibold mb-5">{title}</h1>
        {children}
        <p className="text-sm text-slate-400 mt-5">
          {footerText} <Link className="text-blue-400" to={footerHref}>{footerLink}</Link>
        </p>
      </div>
    </div>
  );
}
