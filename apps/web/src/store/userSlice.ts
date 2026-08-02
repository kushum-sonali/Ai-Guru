import {createSlice}from "@reduxjs/toolkit"
type User={
    name:string;
    email:string;
}
interface UserState{
    user:User|null;
    isOnboarded:boolean;
    isExisting:boolean;
    role:string;
    topics:string[];
    introduction:string;
    loading:boolean;
    step:number;
}
const userSlice = createSlice({
    name:"user",

    initialState:{
        user:null,
        isOnboarded:false,
        role:'',
        topics:[],
        introduction:'',
        loading:true,
        step:1
    } as UserState ,
    
    reducers:{
     setStep:(state,action)=>{
        state.step= action.payload;

     },
   nextStep: (state) => {
  if (state.step < 3) state.step += 1
},
prevStep: (state) => {
  if (state.step > 1) state.step -= 1
},

        
        setUser:(state,action)=>{
            state.user= action.payload as User;
            state.loading=false;
        },
        removeUser:(state)=>{
            state.isOnboarded=false;
            state.user=null;
            state.loading=false;
          
        },
        setRole:(state,action)=>{
         
                state.role = action.payload;
            
        },
        setTopics:(state,action)=>{
            const existingTopics = state.topics.includes(action.payload);
            if(existingTopics){
                state.isExisting=true;
                state.topics= state.topics.filter((topic)=> topic !== action.payload);
            }
            else{
                state.topics.push(action.payload);
            }


},

         onSubmitUser:(state,action) =>{
            state.introduction= action.payload;
            state.isOnboarded=true;
         }                                         

}})
export const {setUser, removeUser, setRole, setTopics, onSubmitUser, setStep, nextStep, prevStep}= userSlice.actions;
export default userSlice.reducer;