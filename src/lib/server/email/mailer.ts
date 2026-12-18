import nodemailer from "nodemailer";

import {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  SMTP_SECURE,
  SMTP_FROM_EMAIL,
} from "$app/env/private";

import type Mail from "nodemailer/lib/mailer";
import type { SelectUser } from "../db/central-schema";
import logger from "#lib/logger/index.ts";

/**
 * Simple client data type for email sending
 */
type SelectClient = {
  email: string;
  language?: string;
};

/**
 * Email recipient interface
 * @interface EmailRecipient
 * @property {string} email - Recipient's email address
 * @property {string} [name] - Optional recipient name
 * @property {string} [language] - Optional language preference (de/en)
 */
export interface EmailRecipient {
  email: string;
  name?: string;
  language?: string;
}

/**
 * Create an EmailRecipient from database user objects
 * @param {SelectClient | SelectStaff} user - Database user object (client or staff)
 * @returns {EmailRecipient} Email recipient object
 * @throws {Error} When user has no email address
 */
export function createEmailRecipient(
  user:
    | SelectClient
    | SelectUser
    | {
        id: string;
        email: string | null;
        name: string | null;
        language?: string | null;
      },
): EmailRecipient {
  // Handle SelectClient type (simple object with just email and language)
  if ("email" in user && !("name" in user) && !("id" in user)) {
    return {
      email: user.email || "",
      name: undefined, // Clients don't have names for privacy
      language: user.language || "de",
    };
  } // Handle SelectUser or generic user type (has name and id)
  else {
    return {
      email: user.email || "",
      name: "name" in user ? user.name || undefined : undefined,
      language: user.language || "de",
    };
  }
}

/**
 * Create SMTP transporter with environment configuration
 * @returns {nodemailer.Transporter} Configured SMTP transporter
 * @throws {Error} When SMTP configuration is incomplete
 * @private
 */
function createTransporter() {
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error("SMTP configuration is incomplete. Please check your environment variables.");
  }
  const config = {
    host: SMTP_HOST,
    port: parseInt(SMTP_PORT),
    secure: SMTP_SECURE === "true",
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  };
  return nodemailer.createTransport(config);
}

/**
 * Send an email with HTML and plain text content
 * @param {EmailRecipient} recipient - Email recipient information
 * @param {string} subject - Email subject line
 * @param {string} htmlContent - HTML email content
 * @param {string} textContent - Plain text email content
 * @throws {Error} When email sending fails
 * @returns {Promise<void>}
 */
export async function sendEmail(
  recipient: EmailRecipient,
  subject: string,
  htmlContent: string,
  textContent: string,
  tenantName: string | undefined,
  attachments?: Mail.Attachment[],
): Promise<void> {
  const transporter = createTransporter();
  logger.setContext("sendMail");

  if (!recipient.email) {
    // Recipient has not stored an email address, so no mail will be send
    logger.info("Recipient has no email address, skipping email sending");
    return;
  }

  const from_address = SMTP_FROM_EMAIL || SMTP_USER;

  if (!from_address) {
    throw new Error("From address is required");
  }

  const mailOptions: Mail.Options = {
    from: {
      name: tenantName || "OpenReception",
      address: from_address,
    },
    to: {
      name: recipient.name || "",
      address: recipient.email,
    },
    subject,
    html: htmlContent,
    text: textContent,
    attachments,
  };

  try {
    await transporter.sendMail(mailOptions);
    logger.debug(`Email sent successfully to ${recipient.email}`);
  } catch (error) {
    logger.error("Failed to send email:", { error });
    throw new Error(`Failed to send email to ${recipient.email}`);
  }
}

/**
 * Test SMTP connection
 * @returns {Promise<boolean>} True if connection successful, false otherwise
 */
export async function testEmailConnection(): Promise<boolean> {
  try {
    logger.setContext("testEmailConnection");
    const transporter = createTransporter();
    await transporter.verify();
    return true;
  } catch (error) {
    logger.error("SMTP connection test failed:", { error });
    return false;
  }
}
