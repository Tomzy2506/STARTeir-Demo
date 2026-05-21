import nodemailer from "nodemailer";

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "587");
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM || "STARTeir <noreply@starteir.com>";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;

const emailEnabled = !!(SMTP_HOST && SMTP_USER && SMTP_PASS);

const transporter = emailEnabled
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
  : null;

async function sendMail(to: string, subject: string, html: string) {
  if (!transporter) {
    console.log(`[EMAIL - not configured] To: ${to} | Subject: ${subject}`);
    return;
  }
  try {
    await transporter.sendMail({ from: SMTP_FROM, to, subject, html });
    console.log(`[EMAIL sent] To: ${to} | Subject: ${subject}`);
  } catch (err) {
    console.error(`[EMAIL failed] To: ${to} | Error:`, err);
  }
}

export async function sendWelcomeEmail(to: string, username: string) {
  await sendMail(
    to,
    "Welcome to STARTeir 🎉",
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h1 style="color:#7c3aed;">Welcome to STARTeir!</h1>
      <p>Hi ${username},</p>
      <p>We're thrilled to have you on board. STARTeir is a platform for Irish and local creators to fund their projects through community support.</p>
      <p>You can now:</p>
      <ul>
        <li>Submit your campaign for review</li>
        <li>Discover and support other projects</li>
        <li>Connect with your community</li>
      </ul>
      <p style="margin-top:24px;">
        <a href="https://starteir.replit.app/start" style="background:#7c3aed;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
          Start your campaign →
        </a>
      </p>
      <p style="color:#888;font-size:12px;margin-top:32px;">STARTeir · Pilot Platform · Supporting real creators</p>
    </div>
    `
  );
}

export async function sendAdminCampaignNotification(campaignTitle: string, creatorUsername: string, campaignId: number) {
  if (!ADMIN_EMAIL) return;
  await sendMail(
    ADMIN_EMAIL,
    `New campaign pending review: "${campaignTitle}"`,
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h2 style="color:#7c3aed;">New Campaign Submitted</h2>
      <p><strong>Campaign:</strong> ${campaignTitle}</p>
      <p><strong>Creator:</strong> ${creatorUsername}</p>
      <p>
        <a href="https://starteir.replit.app/admin" style="background:#7c3aed;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
          Review in Admin →
        </a>
      </p>
    </div>
    `
  );
}

export async function sendCampaignApprovedEmail(to: string, campaignTitle: string, campaignId: number) {
  await sendMail(
    to,
    `Your campaign "${campaignTitle}" is live! 🚀`,
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h2 style="color:#16a34a;">Your campaign is live!</h2>
      <p>Great news — <strong>${campaignTitle}</strong> has been approved and is now visible to supporters on STARTeir.</p>
      <p>
        <a href="https://starteir.replit.app/project/${campaignId}" style="background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
          View your campaign →
        </a>
      </p>
      <p style="color:#888;font-size:12px;margin-top:32px;">Share this link with your community to start getting support!</p>
    </div>
    `
  );
}

export async function sendCampaignRejectedEmail(to: string, campaignTitle: string) {
  await sendMail(
    to,
    `Update on your campaign "${campaignTitle}"`,
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h2 style="color:#dc2626;">Campaign Review Update</h2>
      <p>After reviewing <strong>${campaignTitle}</strong>, we weren't able to approve it at this time.</p>
      <p>Please log in to your dashboard to make updates and resubmit, or reply to this email for more information.</p>
      <p>
        <a href="https://starteir.replit.app/dashboard" style="background:#7c3aed;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
          Go to dashboard →
        </a>
      </p>
    </div>
    `
  );
}
