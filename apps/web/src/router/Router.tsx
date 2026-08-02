import { BrowserRouter, Route, Routes } from "react-router";
import LandingPage from "../pages/LandingPage";
import OnBoarding from "../pages/OnBoarding";
import Dashboard from "../pages/DashBoard"
import SignUp from "../pages/SignUp";
import Login from "../pages/Login";
import AuthSuccess from "../pages/AuthSuccess";
import Voice from "../pages/voice";
import LessonPage from "../pages/LessonPage";
import AgentLessonPage from "../pages/AgentLessionPage";
function Router() {
  return (
    <BrowserRouter>
      <Routes>
        {/* <Route path="/" element={<Voice/>} /> */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/onboarding" element={<OnBoarding/>}  />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/signup" element={<SignUp />} /> 
        <Route path="/login" element={<Login />} /> 
        <Route path="/auth-success" element={<AuthSuccess />} />
       <Route path="/lesson/:id" element={<AgentLessonPage />} />
      </Routes>
    </BrowserRouter>
  );
}
export default Router;
