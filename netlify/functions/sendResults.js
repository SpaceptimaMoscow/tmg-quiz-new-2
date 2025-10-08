const nodemailer = require('nodemailer');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return respond(405, { error: 'Method Not Allowed' });
  }

  let payload;
  try { payload = JSON.parse(event.body || '{}'); }
  catch { return respond(400, { error: 'Bad JSON' }); }

  const { user = {}, duration_ms = 0, duration_human = '', results = {} } = payload;
  const { name = '', phone = '', email = '' } = user;
  if (!name) return respond(400, { error: 'Missing name' });

  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return respond(500, { error: 'SMTP not configured' });

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: (SMTP_SECURE || 'false') === 'true', // true для 465
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const to = 'testin@tmgroup.ru'; // ← фиксированный получатель
  const subject = `Результаты теста: ${name} — ${Number(results.percent || 0)}%`;
  const text = [
    `Кто проходил:`,
    `  Имя: ${name}`,
    `  Телефон: ${phone || '-'}`,
    `  Email: ${email || '-'}`,
    ``,
    `Время прохождения: ${duration_human} (${duration_ms} мс)`,
    ``,
    `Результат:`,
    `  Правильно: ${results.correct} из ${results.total} (${results.percent}%)`,
    `  Неправильно: ${results.incorrect}`,
    `  Пропущено: ${results.skipped}`,
    ``,
    `Дата/время сервера: ${new Date().toISOString()}`
  ].join('\n');

  try {
    const info = await transporter.sendMail({
      from: `"Quiz Bot" <${SMTP_USER}>`,
      to,
      subject,
      text
    });
    console.log('Mail OK:', info.response);
    return respond(200, { ok: true, message: 'Письмо отправлено' });
  } catch (err) {
    console.error('SMTP error:', err && err.message, err && err.code);
    return respond(502, { error: 'SMTP send failed', code: err && err.code, details: err && err.message });
  }
};

function respond(statusCode, body){
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
