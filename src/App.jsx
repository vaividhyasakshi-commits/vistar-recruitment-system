import { Toaster } from "react-hot-toast";
import Apply from "./pages/public/Apply";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/auth/Login";
import Dashboard from "./pages/dashboard/Dashboard";

const roles = [
  "round1",
  "round2",
  "round3",
  "round4",
  "round5",
  "admin"
];

export default function App() {
  return (
    <BrowserRouter>
          <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />

          <Route path="/login" element={<Login />} />
          <Route path="/apply" element={<Apply />} />

          {roles.map(role => (
            <Route
              key={role}
              path={`/dashboard/${role}`}
              element={
                <ProtectedRoute role={role}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
          ))}

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}


