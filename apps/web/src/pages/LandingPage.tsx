import { useNavigate } from "react-router"
import robot from "../assets/robot.svg"
import { useSelector } from "react-redux";
import { useEffect } from "react";
function LandingPage() {
  const navigate= useNavigate();
  const user= useSelector((state: any) => state.user);
  console.log("user from dashboard",user)
  const handleLogin=()=>{
    navigate("/login")
  }
  const handleSignUp=()=>{
    navigate("/signup")
  } 

  useEffect(()=>{
  navigate("/dashboard")
  },[user])





  return (
<div className='min-h-screen bg-[#0a0a0f] text-white margin: 0'>
<nav className="flex justify-between items-center max-w-6xl mx-auto px-6 py-4 mt-6 rounded-full bg-white/5">
  <span className="text-lg font-semibold">AI Guru</span>
  <div className="flex gap-3">
    <button className="px-5 py-2 rounded-full text-sm hover:bg-white/10" onClick={handleLogin}>Login</button>
    <button className="px-5 py-2 rounded-full text-sm bg-sky-600 hover:bg-sky-500" onClick={handleSignUp}>Sign Up</button>
  </div>
</nav>
<div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 items-center gap-12 mt-24">
  {/* left: text */}
  <div>
    <h1 className="text-5xl md:text-6xl font-light leading-tight">
      Learn anything with your AI mentor
    </h1>
    <p className="mt-6 text-gray-400 text-lg">
      Pick your topics, sketch on a whiteboard, and get guidance from an AI that teaches the way you learn.
    </p>
    <button
      onClick={() => navigate("/signup")}
      className="mt-8 px-8 py-3 rounded-full bg-sky-600 hover:bg-sky-500 text-lg"
    >
      Get Started
    </button>
  </div>

  {/* right: glow */}
  <div className="relative h-[400px] hidden md:block">
    <div className="absolute inset-0 bg-sky-600/30 rounded-full blur-3xl" />
      <img src={robot} alt="" className="relative w-full h-full object-contain" />
  </div>
</div>
</div>
  )
}

export default LandingPage