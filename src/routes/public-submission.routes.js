const express = require("express");

const controller = require("../controllers/public-submission.controller");

const router = express.Router();

router.post("/", controller.createSubmission);

module.exports = router;