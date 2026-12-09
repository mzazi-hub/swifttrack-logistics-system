import { 
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import TrackParcel from "./pages/TrackParcel";
import Dashboard from "./pages/Dashboard";
import BookParcel from "./pages/BookParcel";
import RiderDashboard from "./pages/RiderDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

function ProtectedRoute({ children, allowedRole }) {
  const token = localStorage.getItem("access_token");
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (
    allowedRole && 
    (Array.isArray(allowedRole)
    ? !allowedRole.includes(user.role)
    : user.role !== allowedRole)
  ) { 
    return <Navigate to="/" replace />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword/>}/>
        <Route path="/reset-password" element={<ResetPassword/>}/>
        <Route path="/register" element={<Register />} />
        <Route path="/track" element={<TrackParcel/>}/>
        <Route 
         path="/dashboard"
         element={
          <ProtectedRoute allowedRole="customer">
            <Dashboard/>
          </ProtectedRoute>
         }
        />
        <Route
         path="/book"
         element={
          <ProtectedRoute>
            <BookParcel/>
          </ProtectedRoute>
         }
        /> 
        <Route
          path="/rider"
          element={
            <ProtectedRoute allowedRole="rider">
              <RiderDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole={["admin" , "owner"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;