const express = require('express');
const routes = express.Router();
const dashboardcontroller = require('../controller/dashboardcontroller');
const { verifyToken } = require('../middleware/authMiddleware');


routes.get('/getdashboard', dashboardcontroller.getDashboardData);
routes.get('/reports', verifyToken, dashboardcontroller.getAttendanceReport);
routes.get('/attendencehistory', verifyToken, dashboardcontroller.getAttendanceTable);
routes.get('/today-intern-attendance', verifyToken, dashboardcontroller.getCollegeAttendanceReport);



module.exports = routes