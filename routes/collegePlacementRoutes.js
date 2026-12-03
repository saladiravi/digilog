const express = require("express");
const { createCollegePlacement } = require("../controller/collegePlacementController");
const collegePlacementRoutes = express.Router();

// Create college placement officer
collegePlacementRoutes.post("/create", createCollegePlacement);

module.exports = collegePlacementRoutes;
