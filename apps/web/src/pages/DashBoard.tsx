import { useEffect, useState } from "react";
import LogOut from "./LogOut";
import { allTopics } from "../components/AllTopics";
import { useSelector } from "react-redux";
import type { RootState } from "../store/store";
import { Button } from "@mui/material";
import api from "../api/axios";
import * as React from "react";
import { Select, MenuItem } from "@mui/material";
import { useNavigate } from "react-router";
function Dashboard() {
  const [lessons, setLessons] = React.useState([]);
  const [modal, setModal] = useState(false);
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const[allTopicsModal,setAllTopicsModal]= useState(false);
  const [allTopics,setAlltopics]= useState("")

  const userTopics = useSelector((s: RootState) => s.user.topics);
  const [topic, setTopic] = useState("");

  const user = useSelector((state: RootState) => state.user);
const navigate= useNavigate()
  useEffect(() => {
    const res = async () => {
      try {
        const response = await api.get("/lessons");
        const data = await response.data;
        setLessons(data.lessons);
        console.log("lessons", data);
      } catch (error) {
        console.error("Error fetching lessons:", error);
        if(error.status === 401) {
    navigate("/login");
  }
      }
    };
    res();
  }, []);

 

  const handleDeleteLesson = async (id: string) => {
    if (!confirm("Delete this lesson? This can't be undone.")) return;
    try {
      await api.delete(`/lessons/${id}`);
      // remove it from the list without refetching
      setLessons((prev) => prev.filter((l) => l._id !== id));
    } catch (error) {
      console.error("Error deleting lesson:", error);
    }
  };

  const handleStartLession = async () => {
try {
    const response = await api.post("/lessons", {title:"Untitled",topics:[]});
        const data = await response.data;

          navigate(`/lesson/${data.lesson._id}`)

        console.log("lessons", data);
      } 
      catch (error) {
        console.error("Error fetching lessons:", error);
      }
  };





useEffect(()=>{
  if(!user && !user.user) {
  navigate("/login")
};
},[user])



if( !user && !user.user){
  return;
}
  return (
    <div>
      <h1> Welcome to DashBoard</h1>
      <h3>Dear {user?.user?.userName}</h3>
      <h3>your email is {user?.user?.email} </h3>
      {lessons.length === 0 ? (
  <div>Your lessons are empty — create one!</div>
) : (
  <ul>
   {lessons.map((lesson) => (
  <li key={lesson._id} className="flex items-center justify-between border rounded-lg p-3 mb-2">
    <span>{lesson.title || "Untitled"} — {lesson.topics?.join(", ")}</span>
    <div className="flex gap-2">
      <Button variant="contained" onClick={() => navigate(`/lesson/${lesson._id}`)}>
        Open
      </Button>
      <Button variant="outlined" color="error" onClick={() => handleDeleteLesson(lesson._id)}>
        Delete
      </Button>
    </div>
  </li>
))}
  </ul>
)}

      <div>
        <Button onClick={handleStartLession}>Start Lession</Button>
      </div>

   {/* {modal && (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
    <div className="bg-white rounded-xl p-6 w-full max-w-md flex flex-col gap-4">
      <h2 className="text-xl font-bold">New Lesson</h2>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Lesson title"
        className="border rounded-lg px-4 py-2 outline-none focus:border-blue-500"
      />

      <Select value={topic} onChange={(e) => setTopic(e.target.value)} displayEmpty fullWidth>
        <MenuItem value="" disabled>Select a topic</MenuItem>
        <button onClick={handleAllTopics}>topics</button>
        {
          <Select value={allTopics} onChange={(e) => setAlltopics(e.target.value)} displayEmpty fullWidth  >
           <MenuItem value="" disabled>Select a topic</MenuItem>
           {allTopics.map((t)=><MenuItem key={t} value={t}>{t}</MenuItem>)}
            </Select>
        }
        {userTopics.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
      </Select>

      <input type="file" multiple onChange={(e) => setFiles(e.target.files)} />

      <div className="flex gap-2 justify-end">
        <Button onClick={() => setModal(false)}>Cancel</Button>
        <Button variant="contained" onClick={handleClick}>Create Lesson</Button>
      </div>
    </div>
  </div>
)} */}

      <LogOut />
    </div>
  );
}

export default Dashboard;
