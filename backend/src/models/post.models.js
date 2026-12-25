import mongoose from "mongoose";

const postSchema=new mongoose.Schema(
    {
        owner:{
            type:mongoose.Schema.Types.ObjectId,
            ref:"user",
            required :true
        },
        media:[
            {
                url:{
                    type:String,
                    required:true
                },
                publicId:{
                    type:String,
                    required:true
                },
                type:{
                    type:String,
                    enum:["image","video"],
                    required: true
                }

            }
        ],
        caption:{
            type:String,
            trim:true,
            default:""
        },
        postType: {
    type: String,
    enum: ["post", "reel"],
    default: "post"
},
        likes:[
            {
            type:mongoose.Schema.Types.ObjectId,
            ref:"user"
            }
        ],
        
    },
    {
        timestamps:true,
    }
)

const Post = mongoose.model("post",postSchema);

export default Post;
