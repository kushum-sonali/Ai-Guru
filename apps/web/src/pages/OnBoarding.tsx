import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router";
import RoleStep from "../components/onboard/RoleStep"
import TopicStep from "../components/onboard/TopicStep";
import IntroStep from "../components/onboard/IntroStep";
import type { RootState } from "../store/store";

function OnBoarding() {
  const step = useSelector((s: RootState) => s.user.step)
  const isOnboarded = useSelector((s: RootState) => s.user.isOnboarded)
  const navigate = useNavigate()

  useEffect(() => {
    if (isOnboarded) navigate('/dashboard')
  }, [isOnboarded])

  if (step === 1) return <RoleStep />
  if (step === 2) return <TopicStep />
  if (step === 3) return <IntroStep />
  return null
}
export default OnBoarding;