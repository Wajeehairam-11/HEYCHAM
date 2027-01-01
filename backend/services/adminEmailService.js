const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000,
});

// HTML safety
const escapeHtml = (value) => {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

// Email configuration verification
const verifyEmailConfig = async () => {
  if (
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS ||
    !process.env.ADMIN_EMAIL
  ) {
    throw new Error("Admin email configuration is incomplete.");
  }

  await transporter.verify();

  console.log("HEYCHAM Admin Email Service Connected Successfully!");
};

// Central admin email function
const sendAdminAlert = async ({
  subject,
  message,
  eventName = "HEYCHAM Activity",
  attachments = [],
}) => {
  try {
    if (
      !process.env.SMTP_USER ||
      !process.env.SMTP_PASS ||
      !process.env.ADMIN_EMAIL
    ) {
      throw new Error("Admin email configuration is incomplete.");
    }

    const safeSubject = String(subject || "Admin Notification")
      .replace(/[\r\n]/g, " ")
      .slice(0, 150);

    const safeEvent = escapeHtml(eventName);

    const safeMessage = escapeHtml(message)
      .replace(/\r\n|\r|\n/g, "<br>");

    const timestamp = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    });

    const safeAttachments = Array.isArray(attachments)
      ? attachments
      : [];

    const info = await transporter.sendMail({
      from: `"HEYCHAM Admin Alerts" <${process.env.SMTP_USER}>`,
      to: process.env.ADMIN_EMAIL,
      subject: `[HEYCHAM] ${safeSubject}`,

      text: `${eventName}\n\n${message}\n\nTime: ${timestamp} IST`,

      html: `
        <div style="
          background:#F5E9DC;
          padding:30px;
          font-family:Arial,sans-serif;
        ">
          <div style="
            max-width:550px;
            margin:auto;
            background:#fffaf5;
            border-radius:14px;
            padding:28px;
            border:1px solid #dfcbb7;
          ">

            <h1 style="
              color:#76543D;
              margin-top:0;
              letter-spacing:1px;
            ">
              HEYCHAM
            </h1>

            <p style="
              color:#9A785C;
              font-size:13px;
              letter-spacing:1px;
            ">
              CHAT. CONNECT. REPEAT.
            </p>

            <hr style="
              border:0;
              border-top:1px solid #ead9c8;
            ">

            <h2 style="color:#76543D;">
              ${safeEvent}
            </h2>

            <p style="
              color:#49382C;
              line-height:1.7;
              font-size:14px;
            ">
              ${safeMessage}
            </p>

            <p style="
              color:#9A785C;
              font-size:12px;
              margin-top:25px;
            ">
              Time: ${escapeHtml(timestamp)} IST
            </p>

            <hr style="
              border:0;
              border-top:1px solid #ead9c8;
            ">

            <p style="
              color:#9A785C;
              font-size:12px;
            ">
              Automated notification from HEYCHAM.
              Please do not reply to this email.
            </p>

          </div>
        </div>
      `,

      attachments: safeAttachments,
    });

    console.log("Admin alert email sent:", info.messageId);

    return {
      success: true,
      messageId: info.messageId,
    };
  } catch (error) {
    console.error("Admin email error:", error.message);

    return {
      success: false,
      message: error.message,
    };
  }
};

const sendVerificationEmail = async ({
  to,
  subject,
  text,
  html,
}) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("SMTP email configuration is incomplete.");
  }

  if (!to) {
    throw new Error("Recipient email is required.");
  }

  return transporter.sendMail({
    from: `"HEYCHAM" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
};

module.exports = {
  verifyEmailConfig,
  sendAdminAlert,
  sendVerificationEmail,
 sendPasswordResetOtp: async ({ to, otp }) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("SMTP email configuration is incomplete.");
  }

  if (!to || !otp) {
    throw new Error("Recipient email and OTP are required.");
  }

  return transporter.sendMail({
    from: `"HEYCHAM" <${process.env.SMTP_USER}>`,
    to,
    subject: "HEYCHAM - Password Reset OTP",

    text: `Your HEYCHAM password reset OTP is ${otp}. It expires in 10 minutes. Do not share this OTP with anyone.`,

    html: `
      <div style="background:#F5E9DC;padding:30px;font-family:Arial,sans-serif;">
        <div style="max-width:500px;margin:auto;background:#fffaf5;padding:28px;border-radius:14px;text-align:center;">
          <h1 style="color:#76543D;">HEYCHAM</h1>
          <h2 style="color:#49382C;">Password Reset</h2>
          <p style="color:#76543D;">Use this OTP to reset your password.</p>
          <h1 style="letter-spacing:8px;color:#76543D;font-size:32px;">
            ${escapeHtml(otp)}
          </h1>
          <p style="color:#9A785C;">This OTP expires in 10 minutes.</p>
          <p style="color:#9A785C;font-size:12px;">Never share your OTP with anyone.</p>
        </div>
      </div>
    `,
  });
},
};