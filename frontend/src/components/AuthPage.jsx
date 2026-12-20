import { useState } from "react";
import { Eye, EyeOff, MessageCircle, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <main className="grid min-h-[100svh] bg-[#fff7fb] lg:min-h-screen lg:grid-cols-2">
      <section className="hidden lg:flex flex-col justify-between p-14 text-white bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600">
        <div className="flex items-center gap-3 text-2xl font-black"><MessageCircle /> PinkChat</div>
        <div>
          <div className="mb-5 inline-flex rounded-full bg-white/20 px-4 py-2 text-sm"><Sparkles size={16} className="mr-2" /> A little closer, every message</div>
          <h1 className="text-6xl font-black leading-tight">Good talks.<br/>Beautiful connections.</h1>
          <p className="mt-6 max-w-md text-lg text-white/80">Your people, your conversations, all in one lovely place.</p>
        </div>
        <p className="text-sm text-white/70">Private chats · Groups · Voice & video</p>
      </section>
      <section className="flex items-center justify-center px-4 py-8 sm:p-6">
        <form onSubmit={submit} className="w-full max-w-md rounded-[2rem] border border-pink-100 bg-white p-6 shadow-xl shadow-pink-100/70 sm:p-8">
          <div className="mb-8 flex items-center gap-3 text-2xl font-black text-pink-600 lg:hidden"><MessageCircle /> PinkChat</div>
          <p className="text-sm font-bold uppercase tracking-[.2em] text-pink-500">{isRegister ? "Join the conversation" : "Welcome back"}</p>
          <h2 className="mt-2 text-3xl font-black text-slate-900">{isRegister ? "Create your account" : "Sign in to PinkChat"}</h2>
          <p className="mt-2 text-slate-500">Stay close to the people who matter.</p>
          {isRegister && <label className="mt-6 block text-sm font-semibold text-slate-700">Your name<input required value={name} onChange={e=>setName(e.target.value)} className="field mt-2" placeholder="e.g. Ayesha" /></label>}
          <label className="mt-6 block text-sm font-semibold text-slate-700">Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="field mt-2" placeholder="you@example.com" /></label>
          <label htmlFor="auth-password" className="mt-4 block text-sm font-semibold text-slate-700">Password</label>
          <div className="relative mt-2"><input id="auth-password" required minLength="6" type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} className="field pr-12" placeholder="At least 6 characters" /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} aria-controls="auth-password" className="absolute inset-y-0 right-2 grid w-10 place-items-center rounded-lg text-slate-500 hover:bg-pink-50 hover:text-pink-600"><span className="sr-only">{showPassword ? "Hide password" : "Show password"}</span>{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div>
          {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
          <button disabled={busy} className="mt-7 w-full rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 py-3.5 font-bold text-white shadow-lg shadow-pink-200 transition hover:-translate-y-0.5 disabled:opacity-60">{busy ? "Please wait..." : isRegister ? "Create account" : "Login"}</button>
          <p className="mt-6 text-center text-sm text-slate-500">{isRegister ? "Already have an account?" : "New to PinkChat?"} <button type="button" onClick={()=>{setIsRegister(!isRegister);setError("");}} className="font-bold text-pink-600">{isRegister ? "Sign in" : "Create an account"}</button></p>
        </form>
      </section>
    </main>
  );
}
