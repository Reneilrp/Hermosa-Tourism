export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailResult {
  delivered: boolean;
  mode: 'resend' | 'dev-log';
}

export async function sendTransactionalEmail(input: EmailPayload): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'VintaGo Tourism <bookings@vintago.zamboanga.ph>';

  if (!apiKey) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[mailer:dev] To=${input.to} | Subject=${input.subject} | ${input.text}`);
    }
    return { delivered: true, mode: 'dev-log' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    return { delivered: res.ok, mode: 'resend' };
  } catch {
    return { delivered: false, mode: 'resend' };
  }
}
