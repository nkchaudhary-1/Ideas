// Hard rule: the removed Dharamshala sample photos must not survive on a device. An old copy sitting in the library and in a saved project
// is deleted when the app starts. Run the app first (`npm run dev -- -p 3100`).
const { open, settle, S } = require('./lib');
const fs = require('fs');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  → ' + JSON.stringify(extra))); };

const idb = (page, fn, arg) => page.evaluate(async ({ src, arg }) => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('collage-studio', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = (store) => new Promise((res, rej) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const keys = (store) => new Promise((res, rej) => { const q = db.transaction(store).objectStore(store).getAllKeys(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  return await (new Function('all', 'keys', 'arg', `return (${src})(all, keys, arg)`))(all, keys, arg);
}, { src: fn.toString(), arg });

(async () => {
  const { browser, page, logs } = await open();
  page.setDefaultTimeout(25000);
  await page.waitForSelector('[data-testid=home]');
  // an Edit project made of two photos: one carries the name the old sample button gave, the other is an ordinary upload of yours
  await page.click('[data-testid=home-edit]'); await page.waitForSelector('[data-testid=new-project-dialog]');
  await page.setInputFiles('[data-testid=new-project-input]', [
    { name: 'dharamshala-1.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(S + 'sample-1.jpg') },
    { name: 'my-own-photo.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(S + 'sample-2.jpg') },
  ]);
  await page.click('[data-testid=create-project]'); await settle(page, 4000);
  await page.evaluate(() => window.__store.getState().goHome()); await page.waitForSelector('[data-testid=home]'); await settle(page, 3000);

  const state = (page) => idb(page, async (all, keys) => {
    const assets = await all('assets'), projects = await all('projects'), ks = await keys('kv');
    const refs = JSON.stringify(projects).match(/"assetId":"([^"]+)"/g)?.map((m) => m.slice(11, -1)) ?? [];
    return { names: assets.map((a) => a.name).sort(), ids: Object.fromEntries(assets.map((a) => [a.name, a.id])), refs, thumbs: ks.filter((k) => String(k).startsWith('thumb:')).length, blobs: (await keys('blobs')).length };
  });
  const before = await state(page);
  ok(before.names.includes('dharamshala-1.jpg') && before.names.includes('my-own-photo.jpg'), 'set-up: the old-named copy and an ordinary upload are both in the library', before.names);
  ok(before.refs.includes(before.ids['dharamshala-1.jpg']), 'set-up: a saved project shows the old-named copy');
  const oldId = before.ids['dharamshala-1.jpg'], keepId = before.ids['my-own-photo.jpg'];

  // opening the app again: the old copy goes, everything else stays
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid=home]'); await settle(page, 1500);
  const after = await state(page);
  ok(!after.names.some((n) => /dharamshala/i.test(n)), 'the old sample copy is gone from the library', after.names);
  ok(after.names.includes('my-own-photo.jpg'), 'your own upload is kept');
  ok(!after.refs.includes(oldId), 'no saved project refers to it any more', after.refs);
  ok(after.refs.includes(keepId), 'and the project still shows your own photo');
  ok(after.blobs < before.blobs, 'its stored original and preview are deleted too', { before: before.blobs, after: after.blobs });
  ok(after.thumbs < before.thumbs || before.thumbs === 0, 'the project thumbnail that showed it is dropped', { before: before.thumbs, after: after.thumbs });
  const inApp = await page.evaluate(() => window.__store.getState().assets.map((a) => a.name));
  ok(!inApp.some((n) => /dharamshala/i.test(n)), 'and the app does not list it', inApp);

  const errs = logs.filter((l) => !/favicon|ResizeObserver/.test(l));
  ok(errs.length === 0, 'no console errors', errs);
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
