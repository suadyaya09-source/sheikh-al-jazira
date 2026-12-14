# شيخ الجزيرة · Sheikh Al-Jazira

**[العب الآن · Play the game](https://suadyaya09-source.github.io/sheikh-al-jazira/)**

A third-person historical fiction game by **Saud Yahya Al-Balawi**. Release 0.2.0 covers three playable chapters in one northern Arabian settlement and its surrounding desert. Use desktop Chrome or Edge with hardware acceleration and WebGL2. The public game needs no account. Arabic is the default. The top-left language switch enables English.

## بداية الرحلة

اختر **رحلة جديدة**. يبدأ المشهد في الساعة الثانية بعد منتصف الليل سنة ١٢١٥هـ. اضغط مفتاح المسافة للانتقال إلى الحوار التالي أو اضغط Esc لتجاوز المشهد. اختر **خطة سعود** في المجلس الأول ثم **اعتماد الأمر** لتتبع أحداث القصة. تستطيع مغادرة المجلس والعودة إلى النار بالضغط على E.

اتجه شمالًا عبر بوابة القرية وتفقّد البئر إلى يسارك، ثم عُد إلى المجلس. اختر **خطة سعود** في المجلس الثاني ثم **الفصل الثالث**. اخرج من بوابة السوق الشمالية واتجه شرقًا إلى مرقب وادي الذئاب. عُد إلى المجلس لسماع تقرير صقر. افتح الخريطة بمفتاح M وحدّد وجهتك بالنقر على اسم الموقع.

## Playing

Choose **New game**. Space advances dialogue. Escape skips the current scene. The first two councils offer **Saud’s plan** as the manuscript path. Other choices have simulated consequences and lead to free exploration. Check the well west of the market road, return to the council and choose Chapter III after the second canonical order. Take the road through both gates, then turn east to Wolf Valley. Interact with the lookout and return for Saqr’s report. The ride to the lookout is a gameplay adaptation.

| Input | Action |
| --- | --- |
| WASD, mouse, wheel | Move relative to view, orbit, zoom |
| Shift, Alt, Ctrl, Space | Sprint, walk, crouch, jump |
| E, F, H | Interact, mount or dismount, call your horse |
| Left click, R, right click, Q, L | Light strike, heavy strike, guard, dodge, lock on in training |
| M, I, J, T, P | Map, inventory, journal, tribe, photo mode |
| Esc | Release mouse, pause or close the current screen |

Use the training ring east of the council to start a nonlethal bout. Rest at the council after a chapter ending to change the time. The merchant trades dates, camels and tack. Use the council or visit the garden for irrigation. Each channel gives five portions immediately plus one per active minute. Recruitment opens in free exploration.

The council understands a limited set of Arabic and English intents. Try **اعرض حالة الخزينة**, **استدعِ قائد الحرس**, **أريد زيارة السوق**, **جهّز الفرسان** or **أرسل رسولًا للتفاوض**. Story choices need confirmation. Mobilization and seeking allies spend silver when ordered. The interpreter works offline without keys.

Saves are local to the browser and site. Use **Chapters & saves** to export a JSON backup before clearing browser data or changing machines. An import occupies a separate slot. Manual saves survive a new game. Use the journal to replay scenes without rewinding the campaign.

## Local installation

The downloadable project archive includes a prebuilt `dist/`. Extract it, install Node.js 22.12+ if needed and double-click `Play.cmd` on Windows or run `node serve.mjs` from the project folder. Open [the local game](http://127.0.0.1:4173/). Keep the process running during play. The launcher serves only the build over loopback. Direct file URLs do not support the module and asset loader.

For a source checkout use Node 24 or later and the locked dependency graph.

```sh
npm ci
npm run dev
npm run build
node tests/check-build.js
node serve.mjs
```

Assets are already generated. For authoring, run `blender --background --factory-startup --python art/generate.py` from this folder, then rebuild. The generator was run with Blender 5.2.2 LTS.

## Checks

Run `npm test` for the Node scenarios and `node --expose-gc tests/endurance.js` for accelerated simulation. Browser suites need installed Chrome or Edge and the npm development dependencies. With the production server running, execute these in a second terminal.

```sh
node tests/gameplay.js
node tests/views.js
node tests/performance.js
node tests/settlement-qa.js
```

The separate `node tests/riding.test-browser.js` uses the Vite dev server on port 5173 by default. Set `QA_URL` to a different game origin including the final slash to test a production build. Set `QA_BROWSER` to `msedge` for Edge. Set `QA_NO_CAPTURES=1` to skip campaign screenshots. `RECORD_DIR` enables the riding test’s video and Web Audio recording after `npx playwright install ffmpeg`. Screenshots, logs and local captures stay outside the Git history.

The Pages workflow builds from `main` after tests and bundle checks. Only `dist` gets published. See [architecture](docs/Architecture.md), [asset credits](docs/Credits.md), [release notes](CHANGELOG.md) and [limitations](docs/Scope.md).
