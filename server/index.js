const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const ideasRoutes = require("./routes/ideas");
const usersRoutes = require("./routes/users");

const app = express();

app.use(cors());
app.use(express.json());

mongoose.connect(
    "mongodb://127.0.0.1:27017/startuphub"
)
.then(() => {

    console.log("MongoDB connected 🚀");

})
.catch((error) => {

    console.log(error);

});

app.use("/", ideasRoutes);
app.use("/", usersRoutes);

app.get("/", (req, res) => {

    res.send("API працює 🚀");

});

app.listen(5000, () => {

    console.log("Server started on port 5000");

});