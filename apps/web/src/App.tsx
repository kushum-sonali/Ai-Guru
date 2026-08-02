import React from "react";
import "./App.css";
import { useEffect,useState } from "react";
import { useDispatch } from "react-redux";
import { setUser } from "./store/userSlice";
import api from "./api/axios";
import Router from "./router/Router"; 
function App() {
const dispatch= useDispatch();

useEffect(() => {
  const loadUser = async () => {
    const token = localStorage.getItem("token")
    if (!token) return                      // not logged in, nothing to do

    try {
      const res = await api.get("/me")
      dispatch(setUser(res.data.user))
    } catch (error) {
      localStorage.removeItem("token")      // token invalid/expired → clean up
      console.log("session expired")
    }
  }
  loadUser()
}, [])
  return (
    <>
    <Router />
    </>
  )
}
export default App;