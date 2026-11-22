const express = require("express");

const router = express.Router();

const Idea = require("../models/Idea");

router.post("/create-idea", async (req, res) => {

    try {

        const {
            title,
            description,
            author
        } = req.body;

        const newIdea = new Idea({
            title,
            description,
            author
        });

        await newIdea.save();

        res.send("Idea created 🚀");

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

router.get("/ideas", async (req, res) => {

    try {

        const ideas =
            await Idea.find().sort({
                createdAt: -1
            });

        res.json(ideas);

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

router.get("/ideas/:id", async (req, res) => {

    try {

        const idea =
            await Idea.findById(
                req.params.id
            );

        res.json(idea);

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

router.put("/ideas/:id", async (req, res) => {

    try {

        const updatedIdea =
            await Idea.findByIdAndUpdate(
                req.params.id,
                req.body,
                { new: true }
            );

        res.json(updatedIdea);

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

router.delete("/ideas/:id", async (req, res) => {

    try {

        await Idea.findByIdAndDelete(
            req.params.id
        );

        res.send("Idea deleted");

    } catch (error) {

        console.log(error);

        res.status(500).send("Server error");

    }

});

module.exports = router;