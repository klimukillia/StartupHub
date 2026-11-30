const mongoose = require("mongoose");

// Повертає 404 замість 500, якщо в URL некоректний ObjectId
module.exports = function validateId(param = "id") {
    return (req, res, next) => {
        if (!mongoose.isValidObjectId(req.params[param])) {
            return res.status(404).json({ message: "Not found" });
        }
        next();
    };
};
