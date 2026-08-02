import mongoose  from "mongoose";
const userSchema = new mongoose.Schema({
authType:{type:String,required:true},
userName:{type:String,required:false},
password:{type:String,required:false},
email:{type:String,required:true,unique:true,lowercase:true},
role:{type:String,required:false},
topics:{type:[String],required:false},
introduction:{type:String,required:false},
isOnboarded:{type:Boolean,default:false}

},{timestamps:true})

const User = mongoose.model("User",userSchema)
export default User;