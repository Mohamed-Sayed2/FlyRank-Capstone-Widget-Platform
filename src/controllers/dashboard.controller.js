const dashboardService = require("../services/dashboard.service");

async function getDashboard(req, res, next) {
  try {
    const userId = req.user.id;

    const dashboard =
      await dashboardService.getDashboard(
        userId
      );

    return res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboard,
};