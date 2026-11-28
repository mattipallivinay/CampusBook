
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useOutletContext,
} from "react-router-dom";

import DashboardLayout from "./layouts/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import AIAssistant from "./pages/AIAssistant";
import Login from "./pages/Login";
import MyCourses from "./pages/MyCourses";
import CourseCatalog from "./pages/CourseCatalog";
import Resources from "./pages/Resources";
import Marketplace from "./pages/Marketplace";
import type { UserProfile } from "./services/settingsService";
import Quizzes from "./pages/Quizzes";
import Settings from "./pages/Settings";
import FacultyResources from './pages/FacultyResources'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("token");
  const location = useLocation();

  return token ? <>{children}</> : (
    <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  );
}

function RoleRoute({ roles, children }: { roles: UserProfile["role"][]; children: React.ReactNode }) {
  const user = useOutletContext<UserProfile>();
  return roles.includes(user.role) ? <>{children}</> : <Navigate to="/dashboard" replace />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/ai-assistant" element={<AIAssistant />} />
          <Route path="/courses" element={<RoleRoute roles={["STUDENT"]}><MyCourses /></RoleRoute>} />
          <Route path="/course-catalog" element={<CourseCatalog />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/quizzes" element={<Quizzes />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/study-library" element={<Navigate to="/resources" replace />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/faculty-resources" element={<RoleRoute roles={["FACULTY", "ADMIN"]}><FacultyResources /></RoleRoute>} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
