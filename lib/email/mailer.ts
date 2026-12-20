/**
 * Отправка писем.
 *
 * Приоритет:
 * 1) SMTP (nodemailer) — если заданы SMTP_HOST, SMTP_USER, SMTP_PASSWORD.
 * 2) Resend API — если заданы RESEND_API_KEY и EMAIL_FROM.
 * 3) Dev-консоль — если ничего не настроено.
 *
 * Это позволяет пользоваться восстановлением пароля и сменой email
 * локально, без настройки почтового провайдера.
 */
import nodemailer from "nodemailer";

export type SendMailInput = {
  to: string;
  subject: string;
  text: string;
};

export type SendMailResult = {
  delivered: boolean;
  /** Текст письма — чтобы в dev показать ссылку прямо в UI. */
  preview?: string;
};

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** Создать SMTP-транспортер из переменных окружения. */
function createSmtpTransport(): nodemailer.Transporter | null {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;

  if (!host || !user || !password) {
    return null;
  }

  const port = parseInt(process.env.SMTP_PORT ?? "465", 10);
  const secure = process.env.SMTP_SECURE === "true";

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass: password,
    },
  });
}

/** Отправить письмо через SMTP. */
async function sendViaSmtp(
  input: SendMailInput
): Promise<SendMailResult> {
  const transporter = createSmtpTransport();
  if (!transporter) {
    return { delivered: false };
  }

  const from = process.env.SMTP_FROM || process.env.EMAIL_FROM;

  try {
    const info = await transporter.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });

    console.log(`[mailer:smtp] Успешно отправлен. MessageID: ${info.messageId}`);
    return { delivered: true };
  } catch (error) {
    console.error("[mailer:smtp] Не удалось отправить письмо:", error);
    return { delivered: false };
  }
}

/** Отправить письмо через Resend API. */
async function sendViaResend(
  input: SendMailInput
): Promise<SendMailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    return { delivered: false };
  }

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });

    if (res.ok) return { delivered: true };

    console.error("[mailer] Resend вернул ошибку:", res.status, await res.text());
    return { delivered: false };
  } catch (error) {
    console.error("[mailer] Не удалось отправить письмо через Resend:", error);
    return { delivered: false };
  }
}

/** Показать письмо в консоли (dev-режим). */
function devLog(input: SendMailInput): SendMailResult {
  console.log(
    [
      "",
      "[mailer:dev] Письмо не отправлено — почтовый провайдер не настроен.",
      `Кому: ${input.to}`,
      `Тема: ${input.subject}`,
      "",
      input.text,
      "",
    ].join("\n")
  );

  return { delivered: false, preview: input.text };
}

/**
 * Основная функция отправки писем.
 * Приоритет: SMTP → Resend → dev-консоль.
 */
export async function sendMail(
  input: SendMailInput
): Promise<SendMailResult> {
  // 1) SMTP
  const smtpResult = await sendViaSmtp(input);
  if (smtpResult.delivered) return smtpResult;

  // 2) Resend (fallback)
  const resendResult = await sendViaResend(input);
  if (resendResult.delivered) return resendResult;

  // 3) Dev-консоль
  return devLog(input);
}

/** Абсолютная ссылка приложения для писем. */
export function appUrl(path: string): string {
  const base =
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000";

  const normalized = base.endsWith("/") ? base : `${base}/`;
  return new URL(path.replace(/^\//, ""), normalized).toString();
}
