const express = require("express");
const router = express.Router();

const User = require("../models/User");

router.post("/register", async (req, res) => {

    try {

        const { name, email, password } = req.body;

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.send("User already exists");
        }

        const newUser = new User({
            name,
            email,
            password
        });

        await newUser.save();

        res.send("User registered");

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

router.post("/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        const user = await User.findOne({
            email,
            password
        });

        if (!user) {
            return res.send("Invalid credentials");
        }

        res.send("Login success");

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

module.exports = router;