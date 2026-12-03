import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBattle, cleanSources, parseBattleResult, toInlineData } from './battle.js';

const character = (name) => ({
  name,
  franchise: 'Test franchise',
  form: 'Основная версия',
  identified: true,
  stats: { power: 80, speed: 70, magic: 60, durability: 75, intelligence: 85, abilities: 90 },
});

const validResult = {
  left: character('Left'),
  right: character('Right'),
  winner: 'left',
  verdict: 'Левый боец побеждает благодаря превосходству в скорости.',
  sources: [{ title: 'Official profile', url: 'https://example.com/left' }],
};

test('parseBattleResult validates and merges real search sources', () => {
  const response = {
    output_text: JSON.stringify(validResult),
    output: [
      {
        type: 'web_search_call',
        action: {
          sources: [
            { title: 'Right profile', url: 'https://example.com/right' },
            { title: 'Duplicate', url: 'https://example.com/left' },
          ],
        },
      },
    ],
  };

  const result = parseBattleResult(response);
  assert.equal(result.winner, 'left');
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0].url, 'https://example.com/right');
  assert.equal(result.sources[1].url, 'https://example.com/left');
});

test('parseBattleResult rejects invalid stat values', () => {
  const invalid = structuredClone(validResult);
  invalid.left.stats.speed = 101;

  assert.throws(
    () => parseBattleResult({ output_text: JSON.stringify(invalid) }),
    /от 0 до 100/,
  );
});

test('parseBattleResult rejects malformed JSON', () => {
  assert.throws(() => parseBattleResult({ output_text: 'not-json' }), /структурированный ответ/);
});

test('cleanSources removes unsafe and duplicate URLs', () => {
  const sources = cleanSources([
    { title: 'Safe', url: 'https://example.com/a' },
    { title: 'Duplicate', url: 'https://example.com/a' },
    { title: 'Unsafe', url: 'javascript:alert(1)' },
    { title: 'Broken', url: 'not a url' },
  ]);

  assert.deepEqual(sources, [{ title: 'Safe', url: 'https://example.com/a' }]);
});

test('toInlineData preserves image MIME type and bytes', () => {
  const data = toInlineData({ mimetype: 'image/png', buffer: Buffer.from('image') });
  assert.deepEqual(data, {
    mimeType: 'image/png',
    data: Buffer.from('image').toString('base64'),
  });
});

const identities = {
  left: { name: 'Left', searchName: 'Left', franchise: 'Test franchise', form: 'Основная версия', identified: true },
  right: { name: 'Right', searchName: 'Right', franchise: 'Test franchise', form: 'Основная версия', identified: true },
};

const research = async ({ name }) => ({
  queries: [`${name} abilities`],
  sources: [{
    title: `${name} verified profile`,
    url: `https://example.com/${name.toLowerCase()}`,
    snippet: `${name} abilities`,
    content: `${name} has verified canonical abilities.`,
  }],
});

test('analyzeBattle identifies images, researches and compares both fighters', async () => {
  const requests = [];
  const client = {
    models: {
      generateContent: async (options) => {
        requests.push(options);
        return { text: JSON.stringify(requests.length === 1 ? identities : validResult) };
      },
    },
  };
  const file = { mimetype: 'image/png', buffer: Buffer.from('image') };

  const result = await analyzeBattle({
    client,
    model: 'test-model',
    leftFile: file,
    rightFile: file,
    leftName: 'Left',
    rightName: 'Right',
    research,
  });

  assert.equal(requests.length, 2);
  assert.equal(requests[0].model, 'test-model');
  assert.equal(requests[0].config.responseMimeType, 'application/json');
  assert.equal(requests[0].config.httpOptions.timeout, 120_000);
  const images = requests[0].contents[0].parts.filter((part) => part.inlineData);
  assert.equal(images.length, 2);
  assert.ok(images.every((image) => image.inlineData.mimeType === 'image/png'));
  assert.ok(requests[1].contents[0].parts[0].text.includes('verified canonical abilities'));
  assert.equal(result.sources.length, 2);
  assert.equal(result.left.name, 'Left');
  assert.equal(result.right.name, 'Right');
});

test('analyzeBattle rejects battles without research sources', async () => {
  const client = {
    models: { generateContent: async () => ({ text: JSON.stringify(identities) }) },
  };
  const file = { mimetype: 'image/png', buffer: Buffer.from('image') };

  await assert.rejects(
    () => analyzeBattle({
      client,
      model: 'test-model',
      leftFile: file,
      rightFile: file,
      research: async () => ({ queries: [], sources: [] }),
    }),
    (error) => error.code === 'SEARCH_NOT_USED',
  );
});

test('analyzeBattle skips research when a fighter is not identified', async () => {
  let calls = 0;
  const unidentified = structuredClone(identities);
  unidentified.left.identified = false;
  const client = {
    models: {
      generateContent: async () => {
        calls += 1;
        return { text: JSON.stringify(unidentified) };
      },
    },
  };
  const file = { mimetype: 'image/png', buffer: Buffer.from('image') };

  const result = await analyzeBattle({
    client,
    model: 'test-model',
    leftFile: file,
    rightFile: file,
    research: async () => { throw new Error('Research must not run'); },
  });

  assert.equal(calls, 1);
  assert.equal(result.left.identified, false);
  assert.equal(result.left.stats.speed, 0);
  assert.equal(result.sources.length, 0);
});
