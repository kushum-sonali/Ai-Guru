import { useEffect } from "react"
import { useNavigate } from "react-router"

function AuthSuccess() {
    console.log("AuthSuccess mounted, URL:", window.location.href)
  const navigate = useNavigate()

 useEffect(() => {
  const params = new URLSearchParams(window.location.search)
  const urlToken = params.get("token")
  const isOnboarded = params.get("isOnboarded") === "true"

  if (urlToken) {
    localStorage.setItem("token", urlToken)
    navigate(isOnboarded ? "/dashboard" : "/onboarding")
  } else if (localStorage.getItem("token")) {
    // StrictMode re-run or refresh: token already saved earlier
    navigate("/onboarding")
  } else {
    navigate("/login")   // genuinely no token anywhere
  }
}, [])

  return <p>Signing you in…</p>
}

export default AuthSuccess