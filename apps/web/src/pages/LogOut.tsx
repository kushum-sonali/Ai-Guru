import React, { use, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {removeUser} from '../store/userSlice'
import { Button } from '@mui/material';
import { useNavigate } from 'react-router';
import { persistor } from '../store/store';

function LogOut() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user= useSelector((state)=> state.user.user)

  useEffect(()=>{
    if( !user){
       navigate("/login")
       return;
    }
    },[user]) 
    const handleClick=()=>{
        console.log("clicked")     
    dispatch(removeUser());
    localStorage.removeItem("token");
    persistor.purge()  
    navigate("/")
    }
  return (
   <div>
    <Button variant="contained" color="primary" onClick={handleClick}>
        Log Out
        </Button>
   </div>
  )
}

export default LogOut