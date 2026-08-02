import React, { useState } from "react";
import Paper from "@mui/material/Paper";
import { allTopics } from "../AllTopics";
import Box from "@mui/material/Box";
import ArrowCircleRightIcon from "@mui/icons-material/ArrowCircleRight";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router";
import type { RootState } from "../../store/store";
import { setTopics } from "../../store/userSlice";
import ArrowCircleLeftIcon from "@mui/icons-material/ArrowCircleLeft";
import { useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { nextStep } from "../../store/userSlice";
import { prevStep } from "../../store/userSlice";

function TopicStep() {
  const dispatch = useDispatch();
  const selectedTopics = useSelector((state: RootState) => state.user.topics);
  const isOnboarded = useSelector((state: RootState) => state.user.isOnboarded);
  const navigate = useNavigate();
  console.log("isOnboarded ", isOnboarded);

  const handleClick = (option) => {
    dispatch(setTopics(option));

    console.log("option", option);
  };

  const handleClickRight = () => {
    dispatch(nextStep());
  };
  const handleClickLeft = () => {
    dispatch(prevStep());
  };


  return (
    <>
      <div className="flex bg-slate-50 min-h-screen items-center justify-center flex-col">
        <div className=" flex items-end p-3 rounded-full mb-10 ">
          <h1 className="font-bold text-3xl text-black ">
            What do you want to learn?
          </h1>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 max-w-5xl">
          {allTopics.map((topic) => {
            return (
              <Paper
                key={topic}
                onClick={() => handleClick(topic)}
                elevation={5}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  p: 3,
                  cursor: "pointer",
                  border: "none",
                  textAlign: "center",
                  borderRadius: 2,
                  transformStyle: "all 0.2s",
                  fontWeight: 500,
                  minHeight: 80,
                  "&:hover": { backgroundColor: "#f5f5f5" },
                }}
              >
                {topic}
                {selectedTopics.includes(topic) && (
                  <CheckCircleIcon sx={{ color: "#1976d2", ml: 1 }} />
                )}
              </Paper>
            );
          })}
        </div>
        <div className="flex gap-4 mt-10">
          <ArrowCircleLeftIcon
            onClick={handleClickLeft}
            sx={{ fontSize: 60, cursor: "pointer" }}
          />
          <ArrowCircleRightIcon
            onClick={handleClickRight}
            sx={{ fontSize: 60, cursor: "pointer" }}
          />
        </div>
      </div>
    </>
  );
}

export default TopicStep;
