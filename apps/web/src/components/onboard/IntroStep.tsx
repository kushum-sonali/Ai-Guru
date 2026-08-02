import React from 'react'
// import { Input } from '../../../../packages/components/src/components/ui/input'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button';
import { useNavigate } from "react-router";
import { onSubmitUser } from '../../store/userSlice';
import { prevStep } from '../../store/userSlice';
import { useDispatch } from "react-redux";
import ArrowCircleLeftIcon from '@mui/icons-material/ArrowCircleLeft';
import type { RootState } from '../../store/store';
import { useSelector } from "react-redux";
import api from '../../api/axios';
function IntroStep() {
  
    const [about, setAbout] = React.useState('');
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const states= useSelector((state)=> state);
    const isOnboarded = useSelector((state:RootState) => state.user.isOnboarded);
    const role = useSelector((state:RootState)=> state.user.role)
    const topics=useSelector((state:RootState)=> state.user.topics)
    console.log("state", states);
   const handleClick = async () => {
  try {
    await api.post("/onboarding", {
      role,
      topics,
      introduction: about,
    })
    dispatch(onSubmitUser(about))
    navigate("/dashboard")
  } catch (error) {
    console.log("onboarding error", error)
  }
}


    const handleClickLeft=()=>{
        dispatch(prevStep())
        }
  return (
<>
    <div className="flex justify-center items-center min-h-screen bg-slate-50">
  <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-md flex flex-col gap-6">
    <h1 className="text-2xl font-bold text-center">Tell us about yourself</h1>
<p className="text-sm text-slate-500 text-center -mt-4">So we can adapt to your level</p>
{/* <TextField label="Your name" variant="outlined" fullWidth value={name} onChange={(e) => setName(e.target.value)} /> */}
<TextField label="Tell me about yourself" variant="outlined" multiline rows={3} fullWidth value={about} onChange={(e) => setAbout(e.target.value)} />
<Button variant="contained" size="large" fullWidth onClick={handleClick} >
  Finish
</Button>
<div>
   <ArrowCircleLeftIcon onClick={handleClickLeft} sx={{ fontSize: 60, cursor: 'pointer' }} />
</div>
  </div>
</div>
</>
  )
}

export default IntroStep