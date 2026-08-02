import mongoose from "mongoose";
import User from './userSchema.js'

const fileSchema = new mongoose.Schema ({
    fileName:{
        type:String,
        required:false
    },
    fileUrl:{
        type:String,
        required:false
    },
    mimetype:{
        type:String,
        required:false   
    },size:{
        type:Number,
        required:false
    },
    uploadedAt:{
        type:Date,
        default:Date.now
    }

})

const contentSchema = new mongoose.Schema({
    type:{
        type:String,
        enum:["text","image","file"],
        required:false
    },
    text:{
        type:String,
        required:false
    },
    url:{
        type:String
    },
    mimeType:{
        type:String
    },
    fileName:{
        type:String
    },
    size:{
        type:String
    }
})
const messageSchema = new mongoose.Schema({
 role:{
    type:String,
    enum:["user","Ai"],

 },
 content:[contentSchema],


},{timestamps:true})


const lessonSchema = new mongoose.Schema({
    userId:{
        type: mongoose.Schema.Types.ObjectId,
        ref:User,
        required:true
    },
    title:{
        type:String,
        require:false
    },
topics: {
    type: [String],
    require: false,
    default:[]

},
 uploadedFiles: [fileSchema],
 whiteboardData: { type: mongoose.Schema.Types.Mixed },
threadId: { type: String, default: null },
 chats: [messageSchema],
 // simple chat log for the voice/text session: [{ role, text }]
 messages: { type: mongoose.Schema.Types.Mixed, default: [] }
},{timestamps:true})
const Lesson = mongoose.model('Lession',lessonSchema)
export default Lesson;