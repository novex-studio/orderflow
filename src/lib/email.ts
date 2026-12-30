type EmailMessage = {to: string; subject: string; text: string};

type ResendResponse = {
  id?: string;
  name?: string;
  message?: string;
};

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export function isEmailVerificationEnabled(): boolean {
  return process.env.VERCEL_ENV === "production" && isEmailConfigured();
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.error("[orderflow-email] configuration_missing", {
      hasApiKey: Boolean(apiKey),
      hasFrom: Boolean(from)
    });
    throw new Error("EMAIL_NOT_CONFIGURED");
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text
      }),
      cache: "no-store"
    });
  } catch (error) {
    console.error("[orderflow-email] provider_request_failed", {
      errorName: error instanceof Error ? error.name : "UnknownError"
    });
    throw new Error("EMAIL_PROVIDER_REQUEST_FAILED");
  }

  const result = await response.json().catch(() => ({})) as ResendResponse;

  if (!response.ok) {
    console.error("[orderflow-email] provider_rejected", {
      status: response.status,
      code: typeof result.name === "string" ? result.name.slice(0, 100) : undefined,
      message: typeof result.message === "string" ? result.message.slice(0, 300) : undefined
    });
    throw new Error(`EMAIL_PROVIDER_ERROR_${response.status}`);
  }

  console.info("[orderflow-email] provider_accepted", {
    messageId: typeof result.id === "string" ? result.id : undefined
  });
}
