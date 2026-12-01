/**
 * lib/mailer.js — sends the inquiry / questionnaire notification emails (zero dependencies: a minimal SMTP client).
 *
 * Configuration (environment variables, read once at start-up):
 *   MAIL_TO      recipient of the notifications (default: creislerrrr@gmail.com)
 *   SMTP_HOST    e.g. smtp.gmail.com — without it no email is sent (inquiries are still saved in data/inquiries.json)
 *   SMTP_PORT    465 (TLS from the start, default) or 587 (STARTTLS)
 *   SMTP_USER    login, e.g. the Gmail address
 *   SMTP_PASS    password; for Gmail an "app password" (Google account → Security → 2-step verification → App passwords)
 *   MAIL_FROM    sender address (default: SMTP_USER)
 *   SMTP_SECURE  "false" for a plain connection without TLS (local test servers only)
 *
 * Gmail: SMTP_HOST=smtp.gmail.com SMTP_PORT=465 SMTP_USER=you@gmail.com SMTP_PASS='abcd efgh ijkl mnop'
 * The visitor's address is set as Reply-To, so "Reply" in the mailbox answers the customer.
 * Flow: connect → EHLO → (STARTTLS → EHLO) → AUTH LOGIN → MAIL FROM → RCPT TO → DATA → QUIT.
 */
const net = require('node:net');
const tls = require('node:tls');
const os = require('node:os');

const CONFIG = {
    to: process.env.MAIL_TO || 'creislerrrr@gmail.com',
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 465,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
    plain: process.env.SMTP_SECURE === 'false',
};
/** How long one SMTP step may take. */
const TIMEOUT_MS = 20_000;

/** True if email notifications can be sent. */
const mailEnabled = () => Boolean(CONFIG.host && CONFIG.from);

// ---------- Message ----------
/** A header value with non-ASCII characters (Russian, Azerbaijani) as an RFC 2047 encoded word. */
const encodeHeader = (text) => (/^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${Buffer.from(text).toString('base64')}?=`);
/** Only a plain address may go into a header (no line breaks or angle brackets from visitor input). */
const safeAddress = (address) => (/^[^\s<>@,;"]+@[^\s<>@,;"]+$/.test(address || '') ? address : '');

/** The complete message (headers + base64 text body), with CRLF line ends. */
function buildMessage({ subject, text, replyTo }) {
    const body = Buffer.from(text.replace(/\r?\n/g, '\r\n')).toString('base64').replace(/.{76}/g, '$&\r\n');
    const reply = safeAddress(replyTo);
    return [
        `From: ${encodeHeader('VIS website')} <${CONFIG.from}>`,
        `To: <${CONFIG.to}>`,
        ...(reply ? [`Reply-To: <${reply}>`] : []),
        `Subject: ${encodeHeader(subject.replace(/[\r\n]+/g, ' '))}`,
        `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
        `Message-ID: <${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@vis-website>`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        body,
    ].join('\r\n');
}

// ---------- SMTP ----------
/** Reads SMTP replies ("250-…" lines until "250 …") from a socket; the socket can be swapped after STARTTLS. */
function replyReader() {
    let buffer = '';
    let lines = [];
    const waiting = [];
    const ready = [];
    const onData = (chunk) => {
        buffer += chunk.toString('utf8');
        let end;
        while ((end = buffer.indexOf('\r\n')) >= 0) {
            const line = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            lines.push(line);
            if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
                const reply = { code: Number(line.slice(0, 3)), text: lines.join('\n') };
                lines = [];
                if (waiting.length) waiting.shift()(reply);
                else ready.push(reply);
            }
        }
    };
    return {
        attach(socket) { socket.on('data', onData); },
        detach(socket) { socket.off('data', onData); },
        next() { return ready.length ? Promise.resolve(ready.shift()) : new Promise((resolve) => waiting.push(resolve)); },
    };
}

/** Sends one message; resolves when the server accepted it, rejects with the SMTP error otherwise. */
async function sendMail(message) {
    const { host, port, user, pass, plain } = CONFIG;
    const implicitTls = !plain && port === 465;
    let socket = implicitTls
        ? tls.connect({ host, port, servername: host })
        : net.connect({ host, port });
    const reader = replyReader();
    reader.attach(socket);

    const failure = new Promise((resolve, reject) => {
        socket.on('error', reject);
        socket.setTimeout(TIMEOUT_MS, () => reject(new Error('SMTP timeout')));
    });
    failure.catch(() => {}); // a late error after the message was sent must not crash the server
    /** Waits for the next reply and checks its code. */
    const expect = async (codes) => {
        const reply = await Promise.race([reader.next(), failure]);
        if (!codes.includes(reply.code)) throw new Error(`SMTP ${reply.text}`);
        return reply;
    };
    const command = (line, codes) => {
        socket.write(`${line}\r\n`);
        return expect(codes);
    };

    try {
        await expect([220]);
        const helo = os.hostname().replace(/[^\w.-]/g, '') || 'localhost';
        let ehlo = await command(`EHLO ${helo}`, [250]);
        if (!implicitTls && !plain) {
            if (!/STARTTLS/i.test(ehlo.text)) throw new Error('SMTP server does not offer STARTTLS');
            await command('STARTTLS', [220]);
            reader.detach(socket);
            socket = tls.connect({ socket, servername: host });
            reader.attach(socket);
            socket.on('error', () => {}); // errors surface through the next reply / timeout
            await new Promise((resolve, reject) => { socket.once('secureConnect', resolve); socket.once('error', reject); });
            ehlo = await command(`EHLO ${helo}`, [250]);
        }
        if (user) {
            await command('AUTH LOGIN', [334]);
            await command(Buffer.from(user).toString('base64'), [334]);
            await command(Buffer.from(pass).toString('base64'), [235]);
        }
        await command(`MAIL FROM:<${CONFIG.from}>`, [250]);
        await command(`RCPT TO:<${CONFIG.to}>`, [250, 251]);
        await command('DATA', [354]);
        // Body lines are base64, so no line starts with "." (no dot-stuffing needed).
        await command(`${buildMessage(message)}\r\n.`, [250]);
        socket.write('QUIT\r\n');
    } finally {
        socket.end();
    }
}

// ---------- Notification texts ----------
/** Readable text of a contact inquiry. productName(id) gives the English product name. */
function contactMail(entry, productName) {
    const items = entry.items.map((item, i) => {
        const lines = [`${i + 1}. ${item.qty} × ${productName(item.id)} (${item.id})`];
        if (item.tag) lines.push(`   Tag / reference number: ${item.tagNo || '(wanted, number follows)'}`);
        if (item.datasheet) {
            Object.entries(item.datasheet).forEach(([key, value]) => lines.push(`   ${key}: ${value}`));
        }
        return lines.join('\n');
    });
    const text = [
        `New inquiry ${entry.id} from the VIS website (${entry.receivedAt}, language ${entry.lang})`,
        '',
        `Name:     ${entry.name}`,
        `Company:  ${entry.company}`,
        `Email:    ${entry.email}`,
        ...(entry.project ? [`Project:  ${entry.project}`] : []),
        '',
        'Message:',
        entry.message,
        ...(items.length ? ['', `Inquiry list (${items.length}):`, ...items] : []),
    ].join('\n');
    return { subject: `[VIS] Inquiry from ${entry.name} (${entry.company})`, text, replyTo: entry.email };
}

/** Readable text of a questionnaire: its English summary, grouped by section. */
function questionnaireMail(entry) {
    const lines = [];
    let section = null;
    entry.summary.forEach(([title, label, value]) => {
        if (title !== section) {
            section = title;
            lines.push('', `== ${title} ==`);
        }
        lines.push(`${label}: ${value}`);
    });
    const text = [
        `New questionnaire ${entry.id}: ${entry.title}`,
        `Received ${entry.receivedAt}, language ${entry.lang}. The customer was given the reference number ${entry.id}.`,
        ...lines,
    ].join('\n');
    return { subject: `[VIS] Questionnaire: ${entry.title} – ${entry.company} (ref. ${entry.id})`, text, replyTo: entry.email };
}

/** Sends a notification in the background; failures are only logged (the entry is already saved). */
function notify(message) {
    if (!mailEnabled()) return;
    sendMail(message)
        .then(() => console.log(`[mail] sent to ${CONFIG.to}: ${message.subject}`))
        .catch((err) => console.error(`[mail] could not send "${message.subject}": ${err.message}`));
}

module.exports = { CONFIG, mailEnabled, sendMail, notify, contactMail, questionnaireMail, buildMessage };
