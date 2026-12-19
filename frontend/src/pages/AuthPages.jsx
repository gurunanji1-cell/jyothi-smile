import { SignIn, SignUp } from "@clerk/react";
import { Link } from "react-router-dom";
import { ToothMark } from "@/components/site/Logo";
import { LocalSignInCard } from "@/admin/LocalAuth";

const Shell = ({ children }) => (
  <div className="flex min-h-screen bg-slate-50 font-body">
    <div className="hidden w-[45%] flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
      <Link to="/" className="flex items-center gap-3"><ToothMark className="h-10 w-10" /><span className="font-semibold">Trupti Dental Clinic</span></Link>
      <div>
        <h1 className="text-3xl font-bold">Clinic Admin Dashboard</h1>
        <p className="mt-3 max-w-sm text-slate-400">Manage website content and WhatsApp enquiries. Access is limited to approved clinic staff.</p>
      </div>
      <p className="text-xs text-slate-500">Kalaburagi, Karnataka</p>
    </div>
    <div className="flex flex-1 flex-col items-center justify-center p-4">
      {children}
      <Link to="/" className="mt-6 text-sm text-slate-500 hover:text-blue-700" data-testid="signin-back-link">← Back to website</Link>
    </div>
  </div>
);

export const SignInPage = () => <Shell><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></Shell>;
export const LocalSignInPage = () => <Shell><LocalSignInCard /></Shell>;
export const SignUpPage = () => <Shell><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></Shell>;
