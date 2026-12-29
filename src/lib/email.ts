import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { escapeHtml } from "@/lib/security";

const salesEmail = "sales@pautalia.com";

type LeadEmailInput = {
  leadId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  unitCode?: string | null;
  sourcePageUrl: string;
  message?: string | null;
};

async function sendEmail({ to, subject, html, tag }: { to: string; subject: string; html: string; tag: string }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    logger.warn("email.not_configured", { to, subject });
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
      tags: [
        {
          name: "category",
          value: tag,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Resend failed with status ${response.status}`);
  }
}

export async function sendLeadEmails(input: LeadEmailInput) {
  // Everything interpolated into the HTML bodies must come from these escaped values.
  const leadId = escapeHtml(input.leadId);
  const fullName = escapeHtml(input.fullName);
  const email = escapeHtml(input.email);
  const phone = escapeHtml(input.phone);
  const unitCode = escapeHtml(input.unitCode);
  const sourcePageUrl = escapeHtml(input.sourcePageUrl);
  const message = escapeHtml(input.message);

  const buyerUnitLineBg = unitCode ? `<p><strong>Интерес:</strong> ${unitCode}</p>` : "";
  const buyerUnitLineEn = unitCode ? `<p><strong>Interest:</strong> ${unitCode}</p>` : "";
  const adminUnitLine = unitCode ? `<p><strong>Interest:</strong> ${unitCode}</p>` : "";

  const buyerHtml = `
    <p>Здравейте, ${fullName},</p>
    <p>Благодарим Ви за запитването за Pautalia Residence. Търговският ни екип ще се свърже с Вас скоро.</p>
    ${buyerUnitLineBg}
    <p>Референтен номер: ${leadId}</p>
    <p>----- English -----</p>
    <p>Hello ${fullName},</p>
    <p>Thank you for your enquiry about Pautalia Residence. The sales team will follow up with you soon.</p>
    ${buyerUnitLineEn}
    <p>Reference: ${leadId}</p>
  `;

  const adminHtml = `
    <p><strong>New Pautalia lead</strong></p>
    <p><strong>Name:</strong> ${fullName}</p>
    <p><strong>Email:</strong> ${email}</p>
    <p><strong>Phone:</strong> ${phone}</p>
    ${adminUnitLine}
    <p><strong>Source:</strong> ${sourcePageUrl}</p>
    <p><strong>Message:</strong></p>
    <p>${message}</p>
  `;

  await Promise.all([
    sendEmail({
      to: input.email,
      subject: "Получихме Вашето запитване за Pautalia | Your Pautalia enquiry was received",
      html: buyerHtml,
      tag: "inquiry",
    }),
    sendEmail({
      to: salesEmail,
      subject: `[ADMIN][INQUIRY] ${input.unitCode ?? "Pautalia"} - New lead from ${input.fullName}`,
      html: adminHtml,
      tag: "admin-inquiry",
    }),
  ]);
}
