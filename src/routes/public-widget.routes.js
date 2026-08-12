const express = require("express");

const controller = require("../controllers/public-widget.controller");

const router = express.Router();

router.get("/:publicId/config", controller.getConfig);

module.exports = router;