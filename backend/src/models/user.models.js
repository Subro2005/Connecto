import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: "",
    },

    username: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
},

    email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
},

    password: {
      type: String,
      required: true,
      select: false,
    },

    bio: {
      type: String,
      default: "",
    },

    profileimage: {
      type: String,
      default: "",
    },

    profileimagepublicid: {
      type: String,
      default: "",
    },

    coverimage: {
      type: String,
      default: "",
    },

    coverimagepublicid: {
      type: String,
      default: "",
    },

    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
      },
    ],

    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
      },
    ],

    savedposts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "post",
      },
    ],

    // Refresh token
    refreshToken: {
      type: String,
      default: "",
    },

 
    resetPasswordToken: {
      type: String,
      default: "",
    },

    
    resetPasswordExpiry: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);


// Never send secrets to the browser
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.refreshToken;
    delete ret.resetPasswordToken;
    delete ret.resetPasswordExpiry;
    delete ret.profileimagepublicid;
    delete ret.coverimagepublicid;
    return ret;
  },
});


// Hash password before saving
userSchema.pre("save", async function () {

  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);

});


// Check password
userSchema.methods.isPasswordCorrect = async function (password) {

  return await bcrypt.compare(
    password,
    this.password
  );
};


// Generate Access Token
userSchema.methods.generateAccessToken = function () {

  return jwt.sign(
    {
      id: this._id,
      username: this.username,
      email: this.email,
    },

    process.env.ACCESS_TOKEN_SECRET,

    {
      expiresIn: "1h",
    }
  );
};


// Generate Refresh Token
userSchema.methods.generateRefreshToken = function (remember = false) {

  return jwt.sign(
    {
      id: this._id,
      remember,
    },

    process.env.REFRESH_TOKEN_SECRET,

    {
      expiresIn: "7d",
    }
  );
};


const User = mongoose.model("user", userSchema);

export default User;