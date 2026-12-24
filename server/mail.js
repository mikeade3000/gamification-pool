// Email goes through Resend. It is on only when both the key and the sender address are set.
export const makeMail = (e, send = fetch) => e.RESEND_API_KEY && e.MAIL_FROM ? async ({ to, subject, text, html }) => {
  const r = await send(e.RESEND_URL || 'https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${e.RESEND_API_KEY.trim()}`, 'content-type': 'application/json', 'user-agent': 'gamification-pool' }, body: JSON.stringify({ from: e.MAIL_FROM.trim(), to: [to], subject, text, html }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`the email service answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
} : null;

// The account's name is left out on purpose: anyone can type any name at sign-up.
export const resetMail = (to, link) => ({
  to, subject: 'Reset your Gamification Pool password',
  text: `Someone asked to reset the password for this Gamification Pool account.\n\nChoose a new password here:\n${link}\n\nThe link works once and expires in one hour. If you did not ask for this, ignore this email. Your password has not changed.`,
  html: `<div style="font:16px/1.5 Arial,sans-serif;color:#26122b;max-width:520px"><h1 style="font-size:22px">Reset your password</h1><p>Someone asked to reset the password for this Gamification Pool account.</p><p style="margin:24px 0"><a href="${link}" style="background:#c0185f;color:#fff;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block">Choose a new password</a></p><p>The link works once and expires in one hour. If you did not ask for this, ignore this email. Your password has not changed.</p><p style="font-size:14px;color:#6a586e">If the button does not work, copy this address into your browser:<br>${link}</p></div>`,
});
