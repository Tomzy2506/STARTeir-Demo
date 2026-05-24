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
    "Welcome to STARTeir",
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h1 style="color:#7c3aed;">Welcome to STARTeir!</h1>
      <p>Hi ${username},</p>
      <p>We're thrilled to have you on board. STARTeir is a platform for Irish creators to fund their projects through community support.</p>
      <p>You can now submit your campaign for review, discover other projects, and connect with your community.</p>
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
  const campaignUrl = `https://starteir.replit.app/project/${campaignId}`;
  await sendMail(
    to,
    `Your STARTeir campaign is now live`,
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h2 style="color:#16a34a;">Your campaign is now live!</h2>
      <p>Great news — <strong>${campaignTitle}</strong> has been approved and is now visible to supporters on STARTeir.</p>
      <p><strong>Your campaign link:</strong><br/>
        <a href="${campaignUrl}" style="color:#7c3aed;">${campaignUrl}</a>
      </p>
      <p style="background:#fefce8;border:1px solid #fde047;border-radius:8px;padding:12px;font-size:14px;">
        <strong>Before you share publicly:</strong> Please test each of your Stripe reward links to make sure checkout works correctly. Open your campaign, click each "Back this reward" button, and confirm they lead to the right Stripe checkout page.
      </p>
      <p style="margin-top:24px;">
        <a href="${campaignUrl}" style="background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
          View your campaign →
        </a>
      </p>
      <p style="color:#888;font-size:12px;margin-top:32px;">Share this link with your community to start getting support. You can post updates from your creator dashboard at any time.</p>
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

export async function sendFollowerConfirmationEmail(to: string, campaignTitle: string, campaignId: number) {
  const campaignUrl = `https://starteir.replit.app/project/${campaignId}`;
  await sendMail(
    to,
    `You're following "${campaignTitle}" on STARTeir`,
    `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h2 style="color:#7c3aed;">You're following this campaign</h2>
      <p>You've signed up to receive updates for <strong>${campaignTitle}</strong>.</p>
      <p>We'll notify you when the creator posts a new update or when important milestones are reached.</p>
      <p style="margin-top:24px;">
        <a href="${campaignUrl}" style="background:#7c3aed;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
          View the campaign →
        </a>
      </p>
      <p style="color:#888;font-size:12px;margin-top:32px;">You received this because you subscribed to campaign updates on STARTeir. No account required.</p>
    </div>
    `
  );
}
