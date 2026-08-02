import express from "express";
import type { Request, Response, NextFunction } from "express";
import axios from "axios";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();
import connectToMongoDB from "./db.js";
import User from "./userSchema.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import Lesson from "./lessonSchema.js";
import upload from "./multer.js";
import fs from "fs";
// import chatRoutes from "../src/routes/chat.js";
if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");

connectToMongoDB();

const app = express();
const PORT = process.env.PORT || 3000;
// lock CORS to the frontend origin in prod (CLIENT_URL); allow all in dev
app.use(cors({ origin: process.env.CLIENT_URL || true, credentials: true }));
app.use(express.json());
app.use("/uploads", express.static("upload"));

app.get("/", (req, res) => {
  res.send("Hello World!");
});

// Web search for the guru — runs on the SERVER (keeps the API key safe).
// Uses Tavily (AI search). Free key at tavily.com → TAVILY_API_KEY in .env
app.get("/search", async (req, res) => {
  try {
    const q = req.query.q as string;
    if (!q) return res.status(400).json({ error: "missing query" });

    const { data } = await axios.post("https://api.tavily.com/search", {
      api_key: process.env.TAVILY_API_KEY,
      query: q,
      max_results: 5,
      include_answer: true,
      search_depth: "advanced",
    });

    res.json({
      answer: data.answer,
      sources: (data.results || []).map((r: any) => ({
        title: r.title,
        url: r.url,
        snippet: r.content,
      })),
    });
  } catch (error: any) {
    console.log("search error:", error?.response?.data || error.message);
    res.status(500).json({ error: "search failed" });
  }
});

// app.use("/api/chat", chatRoutes);

const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  try {
    const decode = jwt.verify(token, process.env.JWT_SECRET!);
    req.userId = decode.userId;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid token" });
  }
};

app.get("/auth/google", (req, res) => {
  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${process.env.CLIENT_ID}&redirect_uri=${process.env.REDIRECT_URI}&response_type=code&scope=${encodeURIComponent("profile email")}`;
  res.redirect(url);
});

app.get("/auth/callback", async (req, res) => {
  const { code } = req.query;
  console.log("code from calkback", code);
  try {
    // Exchange authorization code for access token
    const { data } = await axios.post("https://oauth2.googleapis.com/token", {
      client_id: process.env.CLIENT_ID,
      client_secret: process.env.CLIENT_SECRET,
      code,
      redirect_uri: process.env.REDIRECT_URI,
      grant_type: "authorization_code",
    });

    const { access_token, id_token } = data;

    // Use access_token or id_token to fetch user profile
    const { data: profile } = await axios.get(
      "https://www.googleapis.com/oauth2/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      },
    );

    // Code to handle user authentication and retrieval using the profile data
    const existingUser = await User.findOne({ email: profile.email });

    let user = existingUser;
    if (!user) {
      user = new User({
        userName: profile.name,
        email: profile.email,
        authType: "google",
        isOnboarded: false,
      });
      await user.save();
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET!, {
      expiresIn: "7d",
    });

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    res.redirect(
      `${clientUrl}/auth-success?token=${token}&isOnboarded=${user.isOnboarded}`,
    );
    console.log(profile);
  } catch (error) {
    console.error("Error:", error);
  }
});

app.get("/logout", (req, res) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(400).json({ message: "Token is required" });
  }
  res.redirect("/login");
});

app.get("/me", authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: "Error fetching user data", error });
  }
});

app.patch("/update", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { role, topics, introduction } = req.body;
    const updatedData: any = {};
    if (role) updatedData.role = role;
    if (topics) updatedData.topics = topics;
    if (introduction) updatedData.introduction = introduction;

    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { $set: updatedData },
      { new: true },
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    res
      .status(200)
      .json({ message: "User updated successfully", user: updatedUser });
  } catch (error) {
    res.status(500).json({ message: "Error updating user data", error });
  }
});

app.put(
  "/change-profile",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { userName } = req.body;
      if (!userName) {
        return res.status(400).json({ message: "Username is required" });
      }

      const user = await User.findByIdAndUpdate(
        req.userId, // which user (from token)
        { userName },
        { new: true },
      ).select("-password");

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.status(200).json({ user });
    } catch (error) {
      res.status(500).json({ message: "Error updating profile", error });
    }
  },
);

app.post("/signup", async (req, res) => {
  try {
    const { userName, email, password } = req.body;
    if (!userName || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    const existingUser = await User.findOne({
      email,
    });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }
    const saltRounds = 10;
    const newPassword = await bcrypt.hash(password, saltRounds);
    const newUser = new User({
      userName,
      email,
      password: newPassword,
      authType: "password",
    });

    await newUser.save();
    const token = jwt.sign(
      { userId: newUser._id }, // payload — what's inside the token
      process.env.JWT_SECRET!, // secret to sign it
      { expiresIn: "7d" }, // expires in 7 days
    );
    const { password: _, ...userWithoutPassword } = newUser.toObject();
    res
      .status(200)
      .json({ message: "Signup successful", token, user: userWithoutPassword });
  } catch (error) {
    res.status(500).json({ message: "Error signing up", error });
  }
});

app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }
    const existingUser = await User.findOne({
      email: email,
    });
    if (!existingUser) {
      return res.status(400).json({ message: "User not found" });
    }
    const { password: _, ...userWithoutPassword } = existingUser.toObject();
    const isPasswordValid = await bcrypt.compare(
      password,
      existingUser.password,
    );
    if (!isPasswordValid) {
      return res.status(400).json({ message: "Invalid password" });
    }

    const token = jwt.sign(
      { userId: existingUser._id },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" },
    );
    res
      .status(200)
      .json({ message: "Login successful", token, user: userWithoutPassword });
  } catch (error) {
    res.status(500).json({ message: "Error logging in", error });
  }
});

app.post(
  "/lessons",
  authMiddleware,
  upload.array("files", 5), // 'files' = field name, 5 = max files
  async (req, res) => {
    try {
      const { topics, title } = req.body;

      // req.files is an array of uploaded files (or empty)
      const uploadedFiles =
        (req.files as Express.Multer.File[])?.map((f) => ({
          fileName: f.originalname,
          fileUrl: `/uploads/${f.filename}`,
          mimeType: f.mimetype,
          size: f.size,
        })) || [];

      const newLesson = new Lesson({
        userId: req.userId,
        topics,
        title,
        uploadedFiles,
      });

      await newLesson.save();
      res.status(201).json({ lesson: newLesson });
    } catch (error) {
      res.status(500).json({ message: "Error creating lesson", error });
    }
  },
);

app.post("/onboarding", authMiddleware, async (req, res) => {
  try {
    const { role, topics, introduction } = req.body;
    if (!role || !topics || !introduction) {
      return res.status(400).json({ message: "All fields are required" });
    }
    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { $set: { role, topics, introduction, isOnboarded: true } },
      { new: true },
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    res
      .status(200)
      .json({
        message: "Onboarding completed successfully",
        user: updatedUser,
      });
  } catch (error) {
    res.status(500).json({ message: "Error during onboarding", error });
  }
});

app.get("/lessons", authMiddleware, async (req, res) => {
  try {
    const lessons = await Lesson.find({
      userId: req.userId,
    }).sort({ uploadedAt: -1 });
    res.status(200).json({ "lessons": lessons });
  } catch (error) {
    res.status(500).json({ message: "Error fetching lessions", error });
  }
});

app.get("/lessons/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const lesson = await Lesson.findById(id);
    if (!lesson) {
      return res.status(404).json({ message: "Lession not found" });
    }
    if (lesson.userId.toString() !== req.userId) {
      return res
        .status(403)
        .json({ message: "Unauthorized to access this lession" });
    }
    res.status(200).json({ lesson });
  } catch (error) {
    res.status(500).json({ message: "Error fetching lessions", error });
  }
});

app.patch("/lessons/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });
    if (lesson.userId.toString() !== req.userId)
      return res.status(403).json({ message: "unauthorised user" });

    const update = {};
    const { title, whiteboardData, threadId, messages } = req.body;
    if (title !== undefined) update.title = title;
    if (whiteboardData !== undefined) update.whiteboardData = whiteboardData;
    if (threadId !== undefined) update.threadId = threadId;
    if (messages !== undefined) update.messages = messages;

    const updated = await Lesson.findByIdAndUpdate(id, { $set: update }, { new: true });
    res.status(200).json({ message: "Lesson updated successfully", lesson: updated });
  } catch (error) {
    res.status(500).json({ message: "Error updating lesson", error });
  }
});

app.delete("/lessons/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const lesson = await Lesson.findById(id);
    if (!lesson) {
      return res.status(400).json({ message: "lesson not found " });
    }
    if (lesson.userId.toString() != req.userId) {
      return res.status(401).json({ message: "unauthorised access" });
    }

    await lesson.deleteOne();
    res.status(200).json({ message: "lesson deleted Succesfully", lesson });
  } catch (error) {
    console.log("error", error);
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
