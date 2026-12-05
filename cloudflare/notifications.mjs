import { contactMethodLabel } from '../showcase/assets/contact.mjs';
import { steps, legacyAnswerLabels } from '../showcase/assets/quiz.config.mjs';
import { pricingLines, attributionLines, regionLabel } from './pricing-labels.mjs';
import { z } from 'zod';
import { isShowcaseLead, showcaseRequest, showcaseQuizLabel } from '../server/showcase-lead.mjs';

const emailAddress = z.string().email();
export function notificationRecipients(raw) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('invalid_notification_recipients');
  const values = raw.split(',').map(value => value.trim());
  if (values.some(value => !emailAddress.safeParse(value).success)) throw new Error('invalid_notification_recipients');
  const seen = new Set();
  const recipients = values.filter(value => {
    const normalized = value.toLowerCase();
    if (seen.has(normalized)) return false;
    seen.add(normalized); return true;
  });
  if (recipients.length > 50) throw new Error('too_many_notification_recipients');
  return recipients;
}
function emailSettings(env) {
  if (!env.RESEND_API_KEY || !env.LEAD_EMAIL_FROM || !env.LEAD_NOTIFICATION_EMAILS) return null;
  const from = env.LEAD_EMAIL_FROM.trim();
  const match = from.match(/^(?:[^<>\r\n]+<([^<>\r\n]+)>|([^<>\r\n]+))$/);
  const address = (match?.[1] || match?.[2] || '').trim();
  if (!emailAddress.safeParse(address).success) throw new Error('invalid_notification_sender');
  return { from, to: notificationRecipients(env.LEAD_NOTIFICATION_EMAILS) };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
export function leadMessage(lead, timeZone = 'Asia/Nicosia', format = 'text') {
  const html = format !== 'text';
  const value = content => html ? `<b>${escapeHtml(content)}</b>` : String(content);
  function dateAndTime(value) {
    const date = new Date(value);
    return [
      'Дата: ' + new Intl.DateTimeFormat('ru-RU', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(date),
      'Время: ' + new Intl.DateTimeFormat('ru-RU', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date),
      'Часовой пояс: ' + (html ? escapeHtml(timeZone) : timeZone)
    ].join('\n');
  }
  if (isShowcaseLead(lead)) {
    const blocks = [
      'Заявка с сайта Spain Property for Sale',
      dateAndTime(lead.savedAt),
      'Имя: ' + value(lead.name) + '\nЯзык: ' + value('Русский'),
      'Способ связи: ' + value(contactMethodLabel(lead.messenger)) + '\nКонтакт: ' + value(lead.contact),
      'Запрос: ' + value(showcaseRequest(lead)),
      ...(lead.quiz ? ['Подбор:\nЦель: ' + value(showcaseQuizLabel(lead, 'purpose')) + '\nТип объекта: ' + value(showcaseQuizLabel(lead, 'type')) + '\nБюджет: ' + value(showcaseQuizLabel(lead, 'budget'))] : []),
      ...attributionLines(lead.attribution).map(line => value(line))
    ];
    if (format === 'email') return '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1c2445">' + blocks.map(block => '<p style="margin:0 0 16px">' + block.replaceAll('\n', '<br>') + '</p>').join('') + '</div>';
    return blocks.join('\n\n');
  }
  const labels = { regions: 'Регион Испании', purpose: 'Цель покупки', propertyType: 'Тип объекта', budgets: 'Бюджет', timeline: Object.hasOwn(legacyAnswerLabels, lead.answers.timeline) ? 'Срок покупки' : 'Приезд в Испанию' };
  const answers = steps.map(question => {
    const values = [].concat(lead.answers[question.id]).map(answer => value(question.options.find(option => option[0] === answer)?.[1] || legacyAnswerLabels[answer] || (question.id === 'regions' ? regionLabel(answer) : answer === 'both' ? 'Квартира и вилла' : answer === 'dynamic' ? 'Индивидуальный бюджет' : answer)));
    return labels[question.id] + (question.id === 'budgets' ? ':\n' + values.join('\n') : ': ' + values.join(', '));
  });
  const blocks = [
    'Заявка с сайта Spain Property for Sale',
    dateAndTime(lead.savedAt),
    'Имя: ' + value(lead.name) + '\nЯзык: ' + value(lead.language === 'ru' ? 'Русский' : 'Английский'),
    'Способ связи: ' + value(contactMethodLabel(lead.messenger)) + '\nКонтакт: ' + value(lead.contact),
    'Критерии подбора:', ...answers,
    ...(lead.answers.onlineViewings === true ? ['Онлайн-просмотры: Хочу смотреть объекты онлайн'] : []),
    ...(lead.answers.checklist === true ? ['Чек-лист: отправить «Что нужно проверить перед покупкой недвижимости в Испании»'] : []),
    ...pricingLines(lead.pricing).map(line => value(line)),
    ...attributionLines(lead.attribution).map(line => value(line))
  ];
  if (format === 'email') return '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1c2445">' + blocks.map(block => '<p style="margin:0 0 16px">' + block.replaceAll('\n', '<br>') + '</p>').join('') + '</div>';
  return blocks.join('\n\n');
}
export function channelConfigured(channel, env) {
  if (channel !== 'email') return false;
  try { return Boolean(emailSettings(env)); } catch { return false; }
}
export async function sendNotification(channel, lead, env, fetcher = fetch) {
  if (channel !== 'email') return false;
  const email = emailSettings(env);
  if (!email) return false;
  const timeZone = env.LEAD_NOTIFICATION_TIME_ZONE || 'Asia/Nicosia';
  const text = leadMessage(lead, timeZone);
  const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `spain-property-lead/${lead.leadId}` },
      body: JSON.stringify({ ...email, subject: 'Заявка с сайта Spain Property for Sale', text, html: leadMessage(lead, timeZone, 'email') })
    });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.id) throw new Error('notification_failed');
  return true;
}
