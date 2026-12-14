function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
const url = route => '#' + escapeHTML(route);
const link = (label, route, css = 'link') => '<a class="' + css + '" href="' + url(route) + '">' + label + '</a>';
const button = (label, action, value = '', css = 'btn') =>
  '<button type="button" class="' + css + '" data-action="' + action + '" data-value="' + escapeHTML(value) + '">' + label + '</button>';
const avatar = (label, tone = 'violet') => '<span class="avatar tone-' + tone + '">' + label + '</span>';
const eyebrow = label => '<span class="eyebrow">' + label + '</span>';

function panel(title, content, tone = '', label = '') {
  return `<div class="panel ${tone ? 'tone-' + tone : ''}">${label ? eyebrow(label) : ''}${title ? '<h3>' + title + '</h3>' : ''}${content}</div>`;
}
function tile(label, title, desc, tone = '', route = '') {
  const tag = route ? 'a' : 'div';
  return `<${tag} class="tile ${tone ? 'tone-' + tone : ''}"${route ? ' href="' + url(route) + '"' : ''}>
    ${eyebrow(label)}<h3>${title}</h3><p>${desc}</p></${tag}>`;
}
const grid = tiles => '<div class="grid-2">' + tiles.join('') + '</div>';
const metrics = items => '<div class="metrics">' + items.map(([label, value, note = '']) =>
  `<div class="stat"><small>${label}</small><strong>${value}</strong>${note ? '<small class="note">' + note + '</small>' : ''}</div>`).join('') + '</div>';
const section = (title, content, action = '') =>
  `<section><div class="section-title"><h2>${title}</h2>${action}</div>${content}</section>`;
const cover = (title, tone) => `<div class="cover tone-${tone}" aria-hidden="true"><small>Обложка</small><strong>${title}</strong></div>`;
function chips(items, active = '') {
  return '<div class="chips">' + items.map(([label, route]) => link(label, route, 'chip' + (label === active ? ' active' : ''))).join('') + '</div>';
}
function screen(mode, title, desc, body, action = '') {
  return { mode, title, desc, body, action };
}

function empty(text) {
  return panel('', '<p>' + escapeHTML(text) + '</p>');
}

function list(items, render, placeholder) {
  return items.length ? '<div class="stack">' + items.map(render).join('') + '</div>' : empty(placeholder);
}

function picture(value, css, fallback) {
  let imageUrl;
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol)) imageUrl = url.href;
  } catch { /* Missing or malformed URLs use the text cover. */ }
  if (!imageUrl) return fallback;
  return `<span class="picture ${css}"><img alt="" loading="lazy" src="${escapeHTML(imageUrl)}"><span hidden>${fallback}</span></span>`;
}

export { escapeHTML, url, link, button, avatar, eyebrow, panel, tile, grid, metrics, section, cover, chips, screen, empty, list, picture };
