import CandidateStatus from "./pages/public/CandidateStatus";
import { Toaster } from "react-hot-toast";
import Apply from "./pages/public/Apply";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/auth/Login";
import Dashboard from "./pages/dashboard/Dashboard";

import {roles} from "./config/walkin";
import Token from "./pages/public/Token";

export default function App() {
  return (
    <BrowserRouter>
          <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />

          <Route path="/login" element={<Login />} />
          <Route path="/apply" element={<Apply />} />
          <Route path="/walkin" element={<Apply onsite={true} />} />
          <Route path="/status" element={<CandidateStatus />} />
          <Route path="/token/:id/:secret" element={<Token />} />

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



