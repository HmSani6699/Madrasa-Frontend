import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { User, Lock, ArrowRight, ArrowLeft, Loader2 } from "lucide-react";
import logo from "../../../public/weblogo.backup.png";
import { getDashboardPathForRole } from "../../utils/authStorage";

const Login = () => {
  const { login, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Auto-redirect already authenticated users (essential for PWA / Home Screen launch)
  useEffect(() => {
    if (!authLoading && user?.role) {
      const target = getDashboardPathForRole(user.role);
      if (target && target !== "/") {
        navigate(target, { replace: true });
      }
    }
  }, [authLoading, user, navigate]);
  const [formData, setFormData] = useState({
    identifier: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { identifier, password } = formData;
      const userData = await login(identifier, password);

      const redirectPath = getDashboardPathForRole(userData.role);
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass p-8 rounded-[12px] shadow-xl border border-white/50">
      <div className="text-center mb-[20px]">

        <div className="flex items-center justify-center mb-[10px]">
          <img src={logo} alt="" className="w-[260px]" />
        </div>


        <h1 className="text-[18px] font-bold text-[#fdac03]">
          Log In
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Email or Phone Number
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              required
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-white/50"
              placeholder="Email or 01XXXXXXXXX"
              value={formData.identifier}
              onChange={(e) =>
                setFormData({ ...formData, identifier: e.target.value })
              }
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="password"
              required
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-white/50"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) =>
                setFormData({ ...formData, password: e.target.value })
              }
            />
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3 px-6 rounded-xl transition-all shadow-lg hover:shadow-primary/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              Sign In <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-gray-500 font-bangla">
        <div>
          একাউন্ট নেই?{" "}
          <Link to="/free-demo" className="text-primary font-semibold hover:underline">
            ফ্রি ডেমোর আবেদন করুন
          </Link>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#1C7D5A] font-semibold mt-1 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>পাবলিক হোম পেজে ফিরে যান</span>
        </Link>
      </div>
    </div>
  );
};

export default Login;
