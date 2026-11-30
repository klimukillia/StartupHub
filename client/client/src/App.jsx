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
import CreateIdea from "./pages/CreateIdea";
import EditIdea from "./pages/EditIdea";
import Profile from "./pages/Profile";
import Messages from "./pages/Messages";
import NotFound from "./pages/NotFound";
import Admin from "./pages/Admin";
import AdminRoute from "./components/AdminRoute";
import InstallPrompt from "./components/InstallPrompt";
import OfflineBanner from "./components/OfflineBanner";

const protect = (element) => <ProtectedRoute>{element}</ProtectedRoute>;

function App() {
    return (
        <AuthProvider>
            <SocketProvider>
            <BrowserRouter>
                <OfflineBanner />
                <Navbar />
                <main>
                    <Routes>
                        <Route path="/" element={<Landing />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/home" element={<Navigate to="/ideas" replace />} />

                        <Route path="/ideas" element={<Ideas />} />
                        <Route path="/idea/:id" element={<IdeaDetails />} />
                        <Route path="/profile/:id" element={<Profile />} />

                        <Route path="/create-idea" element={protect(<CreateIdea />)} />
                        <Route path="/edit-idea/:id" element={protect(<EditIdea />)} />
                        <Route path="/messages" element={protect(<Messages />)} />
                        <Route path="/messages/:id" element={protect(<Messages />)} />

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
                </main>
                <InstallPrompt />
            </BrowserRouter>
            </SocketProvider>
        </AuthProvider>
    );
}

export default App;
