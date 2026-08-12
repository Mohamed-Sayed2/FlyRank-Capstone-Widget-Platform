const authService = require("../services/auth.service");
const {
  registerSchema,
  loginSchema,
} = require("../validators/auth.validator");

async function register(req, res, next) {
  try {
    const result = registerSchema.parse(req.body);

    const data = await authService.register(result);

    res.status(201).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = loginSchema.parse(req.body);

    const data = await authService.login(result);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
};