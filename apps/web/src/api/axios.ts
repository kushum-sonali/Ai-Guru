import axios from "axios";
import { redirect } from "react-router";

// backend URL — from env in production, localhost in dev
export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000";

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.error || error.message;
     
return  Promise.reject({ status, message });    
   
  }
);

export default api;