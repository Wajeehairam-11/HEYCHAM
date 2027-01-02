const express = require("express");
const router = express.Router();

const {
  register,
  login,
  getMe,
  refreshSession,
  logout,
  changePassword,
  requestAccountDeletion,
  requestPasswordResetOtp,
  confirmPasswordReset,
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refreshSession);
router.post("/logout", logout);

router.get("/me", protect, getMe);
router.patch("/change-password", protect, changePassword);
router.delete("/delete-account", protect, requestAccountDeletion);

// PASSWORD RESET
router.post("/password-reset/request", requestPasswordResetOtp);
router.post("/password-reset/confirm", confirmPasswordReset);

module.exports = router;