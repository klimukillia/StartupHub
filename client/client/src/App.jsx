import { lazy, Suspense } from "react";
import Loader from "./components/Loader";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Ideas from "./pages/Ideas";
import IdeaDetails from "./pages/IdeaDetails";
const CreateIdea = lazy(() => import("./pages/CreateIdea"));
const EditIdea = lazy(() => import("./pages/EditIdea"));
const Profile = lazy(() => import("./pages/Profile"));
const Messages = lazy(() => import("./pages/Messages"));
import NotFound from "./pages/NotFound";
const Admin = lazy(() => import("./pages/Admin"));
const Offers = lazy(() => import("./pages/Offers"));
const ForgotPassword = lazy(() => import("./pages/PasswordReset").then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("./pages/PasswordReset").then((m) => ({ default: m.ResetPassword })));
import AdminRoute from "./components/AdminRoute";
import InstallPrompt from "./components/InstallPrompt";
import OfflineBanner from "./components/OfflineBanner";
import VerifyBanner from "./components/VerifyBanner";
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));

const protect = (element) => <ProtectedRoute>{element}</ProtectedRoute>;

function App() {
    return (
        <AuthProvider>
            <SocketProvider>
            <BrowserRouter>
                <OfflineBanner />
                <Navbar />
                <VerifyBanner />
                <main>
                    {/* сторінки завантажуються окремими частинами — головна відкривається швидше */}
                    <Suspense fallback={<Loader />}>
                    <Routes>
                        <Route path="/" element={<Landing />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />
                        <Route path="/reset-password" element={<ResetPassword />} />
                        <Route path="/verify-email" element={<VerifyEmail />} />
                        <Route path="/home" element={<Navigate to="/ideas" replace />} />

                        <Route path="/ideas" element={<Ideas />} />
                        <Route path="/idea/:id" element={<IdeaDetails />} />
                        <Route path="/profile/:id" element={<Profile />} />

                        <Route path="/create-idea" element={protect(<CreateIdea />)} />
                        <Route path="/edit-idea/:id" element={protect(<EditIdea />)} />
                        <Route path="/messages" element={protect(<Messages />)} />
                        <Route path="/messages/:id" element={protect(<Messages />)} />
                        <Route path="/offers" element={protect(<Offers />)} />

                        <Route
                            path="/admin"
                            element={
                                <AdminRoute>
                                    <Admin />
                                </AdminRoute>
                            }
                        />

                        <Route path="*" element={<NotFound />} />
                    </Routes>
                    </Suspense>
                </main>
                <InstallPrompt />
            </BrowserRouter>
            </SocketProvider>
        </AuthProvider>
    );
}

export default App;
