// Заявки с витрины объектов (site/persiana): короткая форма; для «Все объекты» перед ней мини-квиз из трёх вопросов.
// Список объектов синхронизирован с site/shared/data.mjs; цены — для письма оператору.
export const showcaseProperties = {
  'nature-resort': { name: 'Nature Resort', price: 'от €199 900' },
  'horizon-ii': { name: 'Horizon II Resort', price: 'от €219 900' },
  'coronella-living': { name: 'Coronella Living', price: 'от €272 000' },
  'villas-de-la-sal': { name: 'Villas de la Sal', price: '€429 900' },
  'tm-tower': { name: 'TM Tower', price: 'от €607 000' }
};
export const showcaseLeadTypes = ['property_presentation', 'catalog_access'];
export const isShowcaseLead = lead => lead?.kind === 'showcase';
export function showcaseRequest(lead) {
  if (lead.leadType === 'catalog_access') return 'Доступ ко всем объектам';
  const property = showcaseProperties[lead.property];
  return `Презентация объекта: ${property ? `${property.name} (${property.price})` : lead.property}`;
}
// Мини-квиз «Все объекты»: цель, тип, бюджет. Ключи совпадают с site/persiana/render.mjs.
export const showcaseQuiz = {
  purpose: { living: 'Для жизни', investment: 'Для инвестиций / сдачи в аренду' },
  type: { apartment: 'Апартаменты', penthouse: 'Пентхаус', villa: 'Вилла', townhouse: 'Таунхаус / бунгало' },
  budget: {
    to250: 'До €250 000', '250-500': '€250 000 – €500 000', '500-1000': '€500 000 – €1 000 000', from1000: 'Свыше €1 000 000',
    to1000: 'До €1 000 000', '1000-3000': '€1 000 000 – €3 000 000', from3000: 'Свыше €3 000 000'
  }
};
// Виллы и пентхаусы — свои диапазоны бюджета, апартаменты и таунхаусы — базовые.
export const showcaseQuizPremium = ['villa', 'penthouse'];
export const showcaseQuizBudgets = { basic: ['to250', '250-500', '500-1000', 'from1000'], premium: ['to1000', '1000-3000', 'from3000'] };
export const quizBudgetFits = quiz => showcaseQuizBudgets[showcaseQuizPremium.includes(quiz.type) ? 'premium' : 'basic'].includes(quiz.budget);
export const showcaseQuizLabel = (lead, key) => lead.quiz ? showcaseQuiz[key][lead.quiz[key]] || '' : '';
