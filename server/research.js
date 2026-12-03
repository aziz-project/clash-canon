import * as cheerio from 'cheerio';

const MAX_RESPONSE_BYTES = 2_500_000;
const MAX_SOURCE_TEXT = 7000;

const fandomDomains = [
  ['dragon ball', 'dragonball'], ['драгон болл', 'dragonball'], ['жемчуг дракона', 'dragonball'],
  ['dc comics', 'dc'], ['dc universe', 'dc'], ['диси', 'dc'], ['дc', 'dc'],
  ['marvel', 'marvel'], ['марвел', 'marvel'],
  ['naruto', 'naruto'], ['наруто', 'naruto'],
  ['one piece', 'onepiece'], ['ван пис', 'onepiece'],
  ['bleach', 'bleach'], ['блич', 'bleach'],
  ['pokemon', 'pokemon'], ['покемон', 'pokemon'],
  ['attack on titan', 'attackontitan'], ['атака титанов', 'attackontitan'],
  ['my hero academia', 'bokunoheroacademia'], ['геройская академия', 'bokunoheroacademia'],
  ['demon slayer', 'kimetsu-no-yaiba'], ['истребитель демонов', 'kimetsu-no-yaiba'],
  ['jujutsu kaisen', 'jujutsu-kaisen'], ['магическая битва', 'jujutsu-kaisen'],
  ['one punch man', 'onepunchman'], ['ванпанчмен', 'onepunchman'],
  ['fairy tail', 'fairytail'], ['хвост феи', 'fairytail'],
  ['hunter x hunter', 'hunterxhunter'], ['hunter × hunter', 'hunterxhunter'],
  ['jojo', 'jojo'], ['джоджо', 'jojo'],
  ['avatar', 'avatar'], ['аватар', 'avatar'],
  ['miraculous', 'miraculous-ladybug'], ['леди баг', 'miraculous-ladybug'],
  ['ben 10', 'ben10'], ['бен 10', 'ben10'],
  ['adventure time', 'adventuretime'], ['время приключений', 'adventuretime'],
  ['steven universe', 'steven-universe'], ['вселенная стивена', 'steven-universe'],
  ['gravity falls', 'gravityfalls'], ['гравити фолз', 'gravityfalls'],
  ['rick and morty', 'rickandmorty'], ['рик и морти', 'rickandmorty'],
  ['simpsons', 'simpsons'], ['симпсон', 'simpsons'],
  ['spongebob', 'spongebob'], ['губка боб', 'spongebob'],
  ['scooby', 'scoobydoo'], ['скуби', 'scoobydoo'],
  ['disney', 'disney'], ['дисней', 'disney'],
  ['pixar', 'pixar'], ['пиксар', 'pixar'],
  ['dreamworks', 'dreamworks'], ['дримворкс', 'dreamworks'],
  ['star wars', 'starwars'], ['звёздные войны', 'starwars'], ['звездные войны', 'starwars'],
  ['harry potter', 'harrypotter'], ['гарри поттер', 'harrypotter'],
  ['sonic', 'sonic'], ['соник', 'sonic'],
  ['mario', 'mario'], ['марио', 'mario'],
  ['invincible', 'invincible'], ['неуязвимый', 'invincible'],
  ['my little pony', 'mlp'], ['мой маленький пони', 'mlp'],
  ['winx', 'winx'], ['винкс', 'winx'],
  ['shrek', 'shrek'], ['шрек', 'shrek'],
  ['kung fu panda', 'kungfupanda'], ['кунг-фу панда', 'kungfupanda'],
  ['frozen', 'frozen'], ['холодное сердце', 'frozen'],
  ['encanto', 'encanto'], ['энканто', 'encanto'],
  ['toy story', 'toystory'], ['история игрушек', 'toystory'],
  ['incredibles', 'incredibles'], ['суперсемейка', 'incredibles'],
];

const searchAliases = {
  superman: 'Superman Clark Kent',
  'сон гоку': 'Goku',
  goku: 'Goku',
};

async function readLimitedText(response) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let total = 0;

  while (total < MAX_RESPONSE_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = MAX_RESPONSE_BYTES - total;
    const chunk = value.byteLength > remaining ? value.slice(0, remaining) : value;
    chunks.push(decoder.decode(chunk, { stream: true }));
    total += chunk.byteLength;
  }

  await reader.cancel().catch(() => {});
  chunks.push(decoder.decode());
  return chunks.join('');
}

async function fetchJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20_000),
    headers: {
      'User-Agent': 'ClashCanonResearch/1.0 (character encyclopedia research)',
      Accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error(`Research API returned ${response.status} for ${url.hostname}.`);
  return JSON.parse(await readLimitedText(response));
}

function stripHtml(value = '') {
  return cheerio.load(`<div>${value}</div>`)('div').text().replace(/\s+/g, ' ').trim();
}

function relevantText(value = '') {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= MAX_SOURCE_TEXT) return text;

  const keywords = [
    'powers and abilities', 'power and abilities', 'abilities', 'techniques',
    'strength', 'speed', 'durability', 'magic', 'kamehameha', 'способности', 'сила', 'скорость',
  ];
  const lower = text.toLowerCase();
  const indices = keywords.map((keyword) => lower.indexOf(keyword)).filter((index) => index > 0).sort((a, b) => a - b);
  const chunks = [text.slice(0, 1800)];
  let used = chunks[0].length;
  let previous = -1;

  for (const index of indices) {
    if (used >= MAX_SOURCE_TEXT || (previous >= 0 && index - previous < 1400)) continue;
    const start = Math.max(0, index - 250);
    const excerpt = text.slice(start, Math.min(text.length, start + 2300));
    chunks.push(excerpt);
    used += excerpt.length;
    previous = index;
  }

  return chunks.join('\n\n[...]\n\n').slice(0, MAX_SOURCE_TEXT);
}

function wikiUrl(title) {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

function fandomUrl(domain, title) {
  return `https://${domain}.fandom.com/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

async function wikipediaPage(title, snippet) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', prop: 'extracts|info', explaintext: '1', inprop: 'url',
    titles: title, format: 'json',
  });
  const data = await fetchJson(url);
  const page = Object.values(data.query?.pages || {})[0];
  if (!page) return null;

  return {
    title: `${page.title || title} — Wikipedia`,
    url: page.fullurl || wikiUrl(title),
    snippet: stripHtml(snippet),
    content: relevantText(page.extract || stripHtml(snippet)),
  };
}

async function wikipediaSearch(query) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', list: 'search', srsearch: query, srlimit: '4', format: 'json',
  });
  const data = await fetchJson(url);
  return data.query?.search || [];
}

async function searchWikipedia(identity) {
  const searchName = identity.searchName || identity.name;
  const [profileResults, abilityResults] = await Promise.all([
    wikipediaSearch(searchName),
    wikipediaSearch(`${searchName} powers abilities`),
  ]);
  const seen = new Set();
  const search = [...profileResults, ...abilityResults].filter((page) => {
    if (seen.has(page.title)) return false;
    seen.add(page.title);
    return true;
  });
  const normalizedName = searchName.toLowerCase();

  search.sort((a, b) => {
    const aTitle = a.title.toLowerCase();
    const bTitle = b.title.toLowerCase();
    return Number(bTitle === normalizedName) - Number(aTitle === normalizedName)
      || Number(bTitle.includes(normalizedName)) - Number(aTitle.includes(normalizedName));
  });

  const selected = search.length ? [search[0], ...search.slice(1).filter((page) => /power|abilit|technique|skill/i.test(page.title))] : [];
  const pages = await Promise.all(selected.slice(0, 3).map((page) => wikipediaPage(page.title, page.snippet).catch(() => null)));
  return pages.filter(Boolean);
}

function getFandomDomain(franchise) {
  const value = franchise.toLowerCase();
  return fandomDomains.find(([keyword]) => value.includes(keyword))?.[1] || null;
}

async function fandomPage(domain, title, snippet) {
  const url = new URL(`https://${domain}.fandom.com/api.php`);
  url.search = new URLSearchParams({ action: 'parse', page: title, prop: 'text', format: 'json' });
  const data = await fetchJson(url);
  if (!data.parse?.text?.['*']) return null;

  return {
    title: `${data.parse.title || title} — ${domain}.fandom.com`,
    url: fandomUrl(domain, data.parse.title || title),
    snippet: stripHtml(snippet),
    content: relevantText(stripHtml(data.parse.text['*'])),
  };
}

async function searchFandom(identity) {
  const domain = getFandomDomain(identity.franchise);
  if (!domain) return [];

  const searchName = identity.searchName || identity.name;
  const query = searchAliases[searchName.toLowerCase()] || searchName;
  const url = new URL(`https://${domain}.fandom.com/api.php`);
  url.search = new URLSearchParams({
    action: 'query', list: 'search', srsearch: query, srlimit: '5', format: 'json',
  });
  const data = await fetchJson(url);
  const search = data.query?.search || [];
  const normalizedName = searchName.toLowerCase();

  search.sort((a, b) => {
    const aTitle = a.title.toLowerCase();
    const bTitle = b.title.toLowerCase();
    return Number(bTitle === normalizedName || bTitle === query.toLowerCase()) - Number(aTitle === normalizedName || aTitle === query.toLowerCase())
      || Number(bTitle.includes(normalizedName)) - Number(aTitle.includes(normalizedName));
  });

  const selected = search.length ? [search[0], ...search.slice(1).filter((page) => /power|abilit|technique|skill/i.test(page.title))] : [];
  const pages = await Promise.all(selected.slice(0, 3).map((page) => fandomPage(domain, page.title, page.snippet).catch(() => null)));
  return pages.filter(Boolean);
}

export async function researchCharacter(identity) {
  const searchName = identity.searchName || identity.name;
  const queries = [
    `Wikipedia: ${searchName} powers abilities`,
    `Fandom: ${searchAliases[searchName.toLowerCase()] || searchName}`,
  ];
  const [wikipedia, fandom] = await Promise.allSettled([
    searchWikipedia(identity),
    searchFandom(identity),
  ]);

  if (wikipedia.status === 'rejected' && fandom.status === 'rejected') {
    throw new Error('Wikipedia and Fandom are unavailable.');
  }

  const seen = new Set();
  const sources = [...(fandom.value || []), ...(wikipedia.value || [])].filter((source) => {
    if (!source.content || seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  }).slice(0, 6);

  return { queries, sources };
}
