// import { createAgent, tool } from "langchain";

// import * as z from "zod";
// import { HumanMessage } from "langchain";
// import dotenv from "dotenv";
// dotenv.config();
// const multiply = tool(({a,b})=>{
//    return a*b;
// },
// {
//     name: "multiply",
//     description:" Multiplies two numbers",
// schema: z.object({a:z.number(),b:z.number()})
// })

// const agent = createAgent({
//     model: "google-genai:gemini-3.1-flash-lite",
//     tools: [multiply]
// })

// const data= await agent.stream({
//    messages:[new HumanMessage("generate a poem")]},

//    {streamMode:"messages"}
// )
// let result = "";
// for await (const [chunk] of data){
//   if(chunk.type==="ai" && chunk.content){
//     // await new Promise((resolve)=>setTimeout(resolve,250));
//     result += chunk.content;
//     console.log("\n---\nFinal result:", result);
//   }
// }
