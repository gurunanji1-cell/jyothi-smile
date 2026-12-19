import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { LangProvider, SiteProvider } from "@/context/AppContext";
import PublicLayout from "@/components/site/PublicLayout";
import Home from "@/pages/Home";
import About from "@/pages/About";
import Services from "@/pages/Services";
import TechPage from "@/pages/TechSafety";
import { Gallery, Testimonials } from "@/pages/GalleryTestimonials";
import { FAQ, Contact, Privacy } from "@/pages/InfoPages";
import { SignInPage, SignUpPage, LocalSignInPage } from "@/pages/AuthPages";
import { LOCAL_AUTH } from "@/admin/LocalAuth";
import AdminLayout from "@/admin/AdminLayout";
import WebsiteSettings from "@/admin/WebsiteSettings";
import { GalleryAdmin, TestimonialsAdmin, UsersAdmin } from "@/admin/ContentAdmin";
import Patients from "@/admin/Patients";

const AuthWrap = LOCAL_AUTH ? ({ children }) => children : ClerkAuthProvider;

function App() {
  return (
    <LangProvider>
      <SiteProvider>
        <BrowserRouter>
          <AuthWrap>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/services" element={<Services />} />
                <Route path="/technology" element={<TechPage />} />
                <Route path="/gallery" element={<Gallery />} />
                <Route path="/testimonials" element={<Testimonials />} />
                <Route path="/faq" element={<FAQ />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="*" element={<Home />} />
              </Route>
              <Route path="/sign-in/*" element={LOCAL_AUTH ? <LocalSignInPage /> : <SignInPage />} />
              {!LOCAL_AUTH && <Route path="/sign-up/*" element={<SignUpPage />} />}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Patients />} />
                <Route path="whatsapp" element={<Patients />} />
                <Route path="website" element={<WebsiteSettings />} />
                <Route path="gallery" element={<GalleryAdmin />} />
                <Route path="testimonials" element={<TestimonialsAdmin />} />
                {!LOCAL_AUTH && <Route path="users" element={<UsersAdmin />} />}
              </Route>
            </Routes>
          </AuthWrap>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </SiteProvider>
    </LangProvider>
  );
}

export default App;
