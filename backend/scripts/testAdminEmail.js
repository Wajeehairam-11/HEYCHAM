require("dotenv").config();

const {
  verifyEmailConfig,
  sendAdminAlert,
} = require("../services/adminEmailService");

const testEmail = async () => {
  try {
    await verifyEmailConfig();

    const result = await sendAdminAlert({
      subject: "Email Configuration Test",
      eventName: "HEYCHAM Email Test",
      message: "Congratulations! HEYCHAM admin email notifications are working successfully.",
    });

    if (!result.success) {
      throw new Error(result.message);
    }

    console.log("Test email delivered successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Email test failed:", error.message);
    process.exit(1);
  }
};

testEmail();