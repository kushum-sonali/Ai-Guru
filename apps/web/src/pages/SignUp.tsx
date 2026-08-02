import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Button } from "@mui/material";
// import { Button } from "@mui/material"
import api from "../api/axios";
import { useSelector } from "react-redux";

export default function SignUp() {
  const navigate = useNavigate();
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const user = useSelector((state)=>state.user.user);

  const handleSignUp = async () => {
    try {
      const res = await api.post("/signup", { userName, email, password });
      const data = await res.data;
      localStorage.setItem("token", data.token);
      if (res.status === 200) {
        navigate("/onboarding");
      }
      setUserName("");
      setEmail("");
      setPassword("");
      console.log("data", data);
    } catch (error) {
      console.log("error from signup", error);
    }
  };

  const handleGoogleAuth = async () => {
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
    window.open(`${apiUrl}/auth/google`, "_self");
  };

useEffect(()=>{
  if(user && user.user){
    navigate("/dashboard")
  }
},[user])

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-gray-50 text-black">
      <div className="hidden md:flex flex-col justify-center px-20  align-middle items-center relative">
        <div className="absolute inset-0 bg-sky-600/30 rounded-full blur-3xl" />

        <h1 className="text-6xl font-bold">Ai Guru</h1>
        <h3 className="mt-4 text-gray-500">Login/Signup</h3>
      </div>

      <div className="flex items-center justify-center px-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
          <h2 className="text-2xl font-bold text-center mb-6">Sign Up</h2>

          <button
            className="w-full border rounded-lg py-3 mb-4 text-white bg-blue-500"
            onClick={handleGoogleAuth}
          >
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400">or</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          <input
            type="text"
            placeholder="User Name"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            className="w-full border rounded-lg px-4 py-3 mb-4 outline-none focus:border-blue-500"
          />

          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-4 py-3 mb-4 outline-none focus:border-blue-500"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-4 py-3 mb-4 outline-none focus:border-blue-500"
          />

          <button
            onClick={handleSignUp}
            className="w-full bg-sky-500 hover:bg-blue-600 text-white rounded-lg py-3"
          >
            Sign Up
          </button>

          <p className="mt-4 text-sm text-center text-gray-500">
            Already have an account?{" "}
            <Button
              className="text-blue-500 cursor-pointer"
              onClick={() => navigate("/login")}
            >
              Log in now
            </Button>
          </p>
        </div>
      </div>
    </div>
  );
}
