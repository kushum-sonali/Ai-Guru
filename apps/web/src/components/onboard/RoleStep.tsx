import React, { useEffect } from 'react'
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ArrowCircleRightIcon from '@mui/icons-material/ArrowCircleRight';
import { setRole } from '../../store/userSlice';
import {  useDispatch } from 'react-redux';
import { useSelector } from 'react-redux';
import {nextStep} from '../../store/userSlice';
import { setStep } from '../../store/userSlice';

import type { RootState } from '../../store/store';

import { useState } from 'react';
function First() {
//   const [selected, setSelected] = useState(null);
const dispatch = useDispatch();
const role = useSelector((state:RootState) => state.user.role);
const step = useSelector((state:RootState) => state.user.step);
const isOnboarded = useSelector((state:RootState) => state.user.isOnboarded);

const handleClick = (option) => {
  dispatch(setRole(option))
  setTimeout(() => {
    dispatch(setStep(1))
  }, 300)
}

const handleRightClick=()=>{
    dispatch(nextStep())
    }

  console.log("role",role )
  console.log("isOnboard 1",isOnboarded)

  
  return ( 
      <>
       <div className='flex bg-slate-500 min-h-screen items-center justify-center'>
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        '& > :not(style)': {
          m: 1,
          width: 280,
        
        },
      }}
    >
      <Paper 
      onClick={() => handleClick("student") }
      elevation={5} sx={{ display:"flex", alignItems:"center", justifyContent:"center", p:3, cursor:"pointer", border: role === 'student' ? '2px solid blue' : 'none',
       '&:hover': { backgroundColor: '#f5f5f5' }}} > Student 
       {role === 'student' && <CheckCircleIcon sx={{ color: '#1976d2', ml: 1 }} />}
       </Paper>
      <Paper 
      onClick={() => handleClick("professional") }
      elevation={5} sx={{ display:"flex", alignItems:"center", justifyContent:"center", p:3, cursor:"pointer", border: role === 'professional' ? '2px solid blue' : 'none', '&:hover': { backgroundColor: '#f5f5f5' }}} > Working Professional 
      {role ===  'professional' && <CheckCircleIcon sx={{ color: '#1976d2', ml: 1 }} />}
      </Paper>
    </Box>
    <div>
    <ArrowCircleRightIcon onClick={handleRightClick} sx={{ fontSize: 60, cursor: 'pointer' }} />
    </div>
    </div>
      </>
  

  )
}

export default First