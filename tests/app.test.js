const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('package and PWA manifest are valid JSON with expected entry points', () => {
  const pkg = JSON.parse(read('package.json'));
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(pkg.main, 'electron-main.js');
  assert.equal(pkg.scripts.test, 'node --test');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.display, 'standalone');
});

test('all inline JavaScript in the main page parses', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((source) => source.trim());
  assert.ok(scripts.length > 0, 'expected at least one inline script');
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(source, { filename: 'index-inline-' + (index + 1) + '.js' }));
  }
});

test('required chat controls and accessibility labels exist', () => {
  const html = read('index.html');
  for (const selector of ['id="messages"', 'id="input"', 'id="send"', 'id="mic"', 'id="attachmentInput"', 'id="skinSelect"', 'id="reduceMotion"']) {
    assert.ok(html.includes(selector), 'missing ' + selector);
  }
  assert.match(html, /role="log"/);
  assert.match(html, /aria-label="Голосовой ввод"/);
});

test('service worker and memory module JavaScript parse', () => {
  assert.doesNotThrow(() => new vm.Script(read('sw.js'), { filename: 'sw.js' }));
  assert.doesNotThrow(() => new vm.Script(read('katarina-memory.js'), { filename: 'katarina-memory.js' }));
});

test('cloud memory ignores stale responses after account changes and reconnects', () => {
  const source = read('katarina-memory.js');
  assert.match(source, /let bundleRequestId = 0;/);
  assert.match(source, /bundleRequestId \+= 1;\s*busy = false;\s*session = nextSession;\s*bundle = null;/);
  assert.match(source, /async function request\(path, options = \{\}, accessToken = session\?\.access_token\)/);
  assert.match(source, /const token = session\.access_token;\s*const requestId = \+\+bundleRequestId;/);
  assert.match(source, /requestId !== bundleRequestId \|\| session\?\.access_token !== token/);
  assert.match(source, /if \(requestId === bundleRequestId\) \{\s*busy = false;/);
  assert.match(source, /authSubscription\?\.unsubscribe\?\.\(\);[\s\S]*?session = null;\s*bundle = null;/);
});

test('Electron window keeps renderer isolation enabled', () => {
  const source = read('electron-main.js');
  assert.match(source, /nodeIntegration:\s*false/);
  assert.match(source, /contextIsolation:\s*true/);
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'electron-main.js' }));
});

test('voice input reports microphone errors and guards duplicate starts', () => {
  const html = read('index.html');
  assert.match(html, /let voiceStartPending = false;/);
  assert.match(html, /voiceStartPending \|\| micBtn\.classList\.contains\('listening'\)/);
  assert.match(html, /'not-allowed': 'Нет доступа к микрофону/);
  assert.match(html, /'no-speech': 'Не услышала речь/);
  assert.match(html, /recognition\.onresult = \(event\) => \{/);
  assert.match(html, /const transcript = result && result\[0\] && result\[0\]\.transcript;/);
});

test('attachments are deduplicated by File identity, not name and size', () => {
  const html = read('index.html');
  assert.match(html, /pendingAttachments\.some\(x=>x\.file===file\)/);
  assert.doesNotMatch(html, /x\.file\.name===file\.name\s*&&\s*x\.file\.size===file\.size/);
});

test('speech synthesis ignores stale utterance callbacks after replacement', () => {
  const html = read('index.html');
  assert.match(html, /let activeUtterance = null;/);
  assert.match(html, /const isCurrent = \(\) => activeUtterance === utter;/);
  assert.match(html, /if \(!isCurrent\(\)\) return;/);
  assert.match(html, /speech\.cancel\(\);/);
  assert.match(html, /finish\(event\?\.error === 'not-allowed'/);
  assert.match(html, /typeof SpeechSynthesisUtterance === 'undefined'/);
});

test('sending a message invalidates the previous speech utterance before canceling it', () => {
  const html = read('index.html');
  const send = html.slice(html.indexOf('async function handleSend(text)'));
  assert.ok(send.indexOf('activeUtterance = null;') < send.indexOf('window.speechSynthesis.cancel();'));
  assert.match(send, /avatar\.classList\.remove\('speaking', 'syllable'\)/);
});

test('local conversation restore and clear handle unavailable browser storage safely', () => {
  const html = read('index.html');
  const restore = html.match(/function restoreLocalConversation\(\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(restore, 'expected local conversation restore handler');
  assert.ok(restore[1].trimStart().startsWith('try {'), 'storage reads must be inside try/catch');
  const clear = html.match(/clearLocalMemoryButton\.addEventListener\('click', \(\) => \{([\s\S]*?)\n\}\);/);
  assert.ok(clear, 'expected local memory clear handler');
  assert.ok(clear[1].indexOf('conversationMemory = [];') < clear[1].indexOf('localStorage.removeItem(LOCAL_MEMORY_KEY)'), 'in-memory history must clear before storage access');
  assert.match(clear[1], /catch \(error\)/, 'storage removal failures must be handled');
  const toggle = html.match(/localMemoryToggle\.addEventListener\('change', \(\) => \{([\s\S]*?)\n\}\);/);
  assert.ok(toggle, 'expected local memory preference handler');
  const disable = toggle[1].slice(toggle[1].indexOf('} else {'));
  assert.ok(disable.indexOf('conversationMemory = [];') < disable.indexOf('localStorage.removeItem(LOCAL_MEMORY_OPT_IN_KEY)'), 'in-memory history must clear before storage deletion');
});

test('attachment model prompt uses real line breaks and memory save reports failures', () => {
  const html = read('index.html');
  assert.ok(html.includes("return 'ФАЙЛ: ' + file.name + '\\n' + content;"));
  assert.ok(html.includes("}).filter(Boolean).join('\\n\\n');"));
  assert.match(html, /function saveLocalConversation\(\)\s*\{[\s\S]*?return true;[\s\S]*?return false;/);
  assert.match(html, /const saved = saveLocalConversation\(\);\s*if \(saved\) localMemoryStatus/);
});


test('scanned PDF attachments have a bounded local OCR fallback', () => {
  const html = read('index.html');
  assert.match(html, /out\.replace\(\/\\s\/g,''\)\.length>=40/);
  assert.match(html, /Math\.min\(doc\.numPages,3\)/);
  assert.match(html, /Tesseract\.recognize\(canvas,'rus\+eng'\)/);
  assert.match(html, /canvas\.width=0;canvas\.height=0/);
  assert.match(html, /finally\{\s*canvas\.width=0;canvas\.height=0;\s*\}/);
  assert.match(html, /finally\{\s*try\{\s*await doc\.destroy\(\);?\}/);
  assert.match(html, /Scanned PDF OCR failed/);
});

test('speech boundary callbacks ignore superseded utterances', () => {
  const html = read('index.html');
  assert.match(html, /activeUtterance !== utter \|\| !isSpeaking/);
});

test('attachment processing snapshots the queue and preserves files added mid-send', () => {
  const html = read('index.html');
  const prepare = html.slice(html.indexOf('async function prepareAttachments'), html.indexOf('function analyzeAttachmentContents'));
  assert.match(prepare, /items=pendingAttachments\.slice\(\)/);
  assert.match(prepare, /function removePreparedAttachments\(items\)/);
  assert.match(prepare, /if\(!prepared\.has\(item\)\)return true/);
  const send = html.slice(html.indexOf('async function handleSend'), html.indexOf('// Голосовой ввод'));
  assert.ok(send.indexOf('const attachmentsToSend=pendingAttachments.slice()') < send.indexOf('await prepareAttachments(attachmentsToSend)'));
  assert.match(send, /if\(originalText\)input\.value=''/);
  assert.match(send, /if\(originalText && !userMessageRecorded && !input\.value\)input\.value=originalText/);
});

test('audio duration is checked before full decode and unsupported formats are explicit', () => {
  const html = read('index.html');
  const audio = html.slice(html.indexOf('async function transcribeAttachment'), html.indexOf('let localCaptioner'));
  assert.ok(audio.indexOf('audio.onloadedmetadata') < audio.indexOf('ctx.decodeAudioData'), 'metadata duration must be checked before decoding');
  assert.match(audio, /if\(duration>120\)/);
  assert.match(audio, /finally\{if\(metadataUrl\)URL\.revokeObjectURL\(metadataUrl\);\}/);
  assert.match(html, /Старый формат '\+\(name\.endsWith\('\.doc'\)\?'DOC':'PPT'\)/);
  assert.match(html, /не анализирует видеоряд и звук видео/);
});

test('local model stop invalidates in-flight loading and unloads a late engine', () => {
  const html = read('index.html');
  assert.match(html, /let localModelLoadId = 0;/);
  assert.match(html, /let localModelLoading = false;/);
  assert.match(html, /const loadId = \+\+localModelLoadId;/);
  assert.match(html, /if \(loadId !== localModelLoadId\) \{[\s\S]*?await engine\.unload\(\)/);
  const stop = html.slice(html.indexOf("stopLocalModelButton.addEventListener('click'"));
  assert.ok(stop.indexOf('localModelLoadId += 1;') < stop.indexOf('localModelEngine.unload()'));
  assert.match(stop, /Остановка запрошена[\s\S]*?после её завершения/);
});


test('EPUB, PPTX and ODT attachments use bounded local ZIP text extraction', () => {
  const html = read('index.html');
  assert.ok(html.includes('epub|pptx|odt'));
  assert.ok(html.includes('jszip/3.10.1'));
  assert.ok(html.includes('META-INF/container.xml'));
  assert.ok(html.includes("getElementsByTagName('parsererror').length"));
  assert.ok(html.includes('const resolveArchivePath=(base,href)=>'));
  assert.ok(html.includes('decodeURIComponent(raw)'));
  assert.ok(html.includes("decoded.startsWith('/')"));
  assert.ok(html.includes("part==='..'"));
  assert.ok(html.includes('ppt\\/slides') && html.includes('slide'));
  assert.ok(html.includes('content.xml'));
  assert.ok(html.includes('slice(0,16000)'));
});




test('service worker waits for cache writes and keeps cache failures non-fatal', () => {
  const source = read('sw.js');
  assert.match(source, /async function cacheSuccessfulResponse\(request, response\)/);
  assert.match(source, /await cache\.put\(request, response\.clone\(\)\)/);
  assert.match(source, /catch \(error\) \{[\s\S]*?Katarina cache update failed/);
  assert.match(source, /\.then\(async response => \{\s*if \(response\.status >= 500\)/);
  assert.equal((source.match(/await cacheSuccessfulResponse\(request, response\)/g) || []).length, 2);
  assert.doesNotMatch(source, /caches\.open\(CACHE\)\.then\(cache => cache\.put/);
});


test('user message is recorded before slow attachment parsing begins', () => {
  const html = read('index.html');
  const send = html.slice(html.indexOf('async function handleSend(text)'), html.indexOf('// Голосовой ввод'));
  const record = send.indexOf("addMessage(originalText || 'Посмотри, пожалуйста, прикреплённые материалы.', 'user')");
  const parse = send.indexOf('await prepareAttachments(attachmentsToSend)');
  assert.ok(record >= 0 && parse > record, 'the original message must be recorded before attachment parsing');
  assert.match(send, /let userMessageRecorded=false;/);
  assert.match(send, /if\(originalText && !userMessageRecorded && !input\.value\)input\.value=originalText/);
  assert.match(send, /Сами файлы не сохраняются в истории беседы/);
  assert.doesNotMatch(send, /addMessage\(originalText \|\| 'Посмотри, пожалуйста, прикреплённые материалы\.', 'user'\);[\s\S]*?await prepareAttachments[\s\S]*?addMessage\(originalText \|\|/);
});


test('local conversation retries with a shorter recent history only on quota errors', () => {
  const html = read('index.html');
  const save = html.slice(html.indexOf('function saveLocalConversation()'), html.indexOf('function restoreLocalConversation()'));
  assert.match(save, /QuotaExceededError/);
  assert.match(save, /for \(const limit of \[20, 10\]\)/);
  assert.match(save, /conversationMemory\.slice\(-limit\)/);
  assert.match(save, /Мало места в памяти браузера/);
  assert.match(save, /if \(!\(retryError\?\.name === 'QuotaExceededError'/);
  assert.match(save, /return false;/);
});

test('service worker falls back to cached content for server errors but not ordinary client errors', () => {
  const source = read('sw.js');
  assert.match(source, /if \(response\.status >= 500\)/);
  assert.match(source, /const cached = await caches\.match\(request\)/);
  assert.match(source, /await caches\.match\(new URL\('index\.html', base\)\.href\)/);
  assert.match(source, /await cacheSuccessfulResponse\(request, response\)/);
  assert.match(source, /\.catch\(\(\) => caches\.match\(request\)\)/);
});


test('ZIP attachment parsing rejects oversized and highly expanded archives before extraction', () => {
  const html = read('index.html');
  const helper = html.slice(html.indexOf('async function validateZipAttachment(file)'), html.indexOf('async function extractAttachmentText(item)'));
  const zip = html.slice(html.indexOf("if(/\\.(epub|pptx|odt)$/i.test(name))"), html.indexOf("if(/\\.docx$/i.test(name)"));
  assert.match(helper, /maxArchiveBytes=25\*1024\*1024/);
  assert.match(helper, /file\.size>maxArchiveBytes/);
  assert.match(helper, /maxEntries=500/);
  assert.match(helper, /entries\.length>maxEntries/);
  assert.match(helper, /entry\._data\?\.uncompressedSize/);
  assert.match(helper, /maxEntryBytes=12\*1024\*1024/);
  assert.match(helper, /maxExpandedBytes=60\*1024\*1024/);
  assert.ok(zip.includes('validateZipAttachment(file)'));
  assert.ok(zip.indexOf('validateZipAttachment(file)') < zip.indexOf('const xmlText=async path'));
});


test('office archives and large PDF inputs are bounded before parsing', () => {
  const html = read('index.html');
  const helper = html.slice(html.indexOf('async function validateZipAttachment(file)'), html.indexOf('async function extractAttachmentText(item)'));
  assert.match(helper, /maxArchiveBytes=25\*1024\*1024/);
  assert.match(helper, /maxEntryBytes=12\*1024\*1024/);
  assert.match(helper, /maxExpandedBytes=60\*1024\*1024/);
  assert.match(helper, /maxEntries=500/);
  const extract = html.slice(html.indexOf('async function extractAttachmentText(item)'), html.indexOf('async function prepareAttachments'));
  assert.match(extract, /if\(file\.size>30\*1024\*1024\).*?PDF больше 30 МБ/s);
  assert.match(extract, /if\(\/\\.docx\$\/i\.test\(name\)\|\|type\.includes\('wordprocessingml'\)\)\{\s*await validateZipAttachment\(file\)/);
  assert.match(extract, /if\(\/\\\.xlsx\$\/i\.test\(name\)\|\|type\.includes\('openxmlformats-officedocument\.spreadsheetml'\)\)await validateZipAttachment\(file\)/);
  assert.match(extract, /if\(file\.size>25\*1024\*1024\).*?Таблица больше 25 МБ/s);
});


test('EPUB chapter paths cannot escape the archive root or use external URLs', () => {
  const html = read('index.html');
  const extract = html.slice(html.indexOf('async function extractAttachmentText(item)'), html.indexOf('async function prepareAttachments'));
  assert.match(extract, /decoded\.startsWith\('\/'\)/);
  assert.ok(extract.includes("decoded.includes('\\\\')"));
  assert.match(extract, /\^\[a-z\]\[a-z0-9\+\.\-\]\*:/);
  assert.match(extract, /if\(!stack\.length\)throw new Error\('Путь EPUB выходит за пределы архива'\)/);
  assert.ok(extract.includes("resolveArchivePath('',rootfileRaw)"));
  assert.ok(extract.includes("Недопустимый путь к package.opf в EPUB"));
});


test('EPUB archive path resolver rejects single backslashes and malformed encodings at runtime', () => {
  const html = read('index.html');
  const match = html.match(/const resolveArchivePath=\(base,href\)=>\{[\s\S]*?\};\s*const textFromXml=/);
  assert.ok(match, 'expected the actual EPUB path resolver');
  const declaration = match[0].replace(/;\s*const textFromXml=$/, ';').replace('const resolveArchivePath=', 'globalThis.resolveArchivePath=');
  const context = {};
  vm.runInNewContext(declaration, context);
  const resolve = context.resolveArchivePath;
  assert.equal(resolve('OPS/Text', 'chapter%201.xhtml'), 'OPS/Text/chapter 1.xhtml');
  assert.equal(resolve('OPS/Text', '../Images/cover.png'), 'OPS/Images/cover.png');
  assert.throws(() => resolve('', '../outside.opf'), /выходит за пределы/);
  assert.throws(() => resolve('', 'folder\\secret.opf'), /Недопустимый путь/);
  assert.throws(() => resolve('', '%E0%A4%A'), error => error && error.name === 'URIError');
  assert.throws(() => resolve('', 'https://example.com/book.opf'), /Недопустимый путь/);
});


test('attachment readers reject oversized text and image inputs before decoding', () => {
  const html = read('index.html');
  const extract = html.slice(html.indexOf('async function extractAttachmentText(item)'), html.indexOf('async function prepareAttachments'));
  assert.ok(extract.includes("file.size>10*1024*1024)return 'Текстовый файл больше 10 МБ"));
  assert.ok(extract.includes("file.size>15*1024*1024)return 'Изображение больше 15 МБ"));
  assert.ok(extract.indexOf("file.size>10*1024*1024") < extract.indexOf('let value=await file.text()'));
  assert.ok(extract.indexOf("file.size>15*1024*1024") < extract.indexOf("Tesseract.recognize(file"));
});

test('PDF loading task is destroyed when its document promise rejects', () => {
  const html = read('index.html');
  const extract = html.slice(html.indexOf("const loadingTask=pdfjs.getDocument"), html.indexOf("if(/\\.(epub|pptx|odt)$/i.test(name))"));
  assert.match(extract, /catch\(error\)\{try\{await loadingTask\.destroy\(\);\}/);
});


test('failed local model module imports can be retried', () => {
  const html = read('index.html');
  const load = html.slice(html.indexOf('async function loadLocalModel()'), html.indexOf('async function getLocalModelReply'));
  assert.match(load, /catch \(error\) \{ localModelModulePromise = null; throw error; \}/);
});

test('oversized image attachments do not create preview object URLs', () => {
  const html = read('index.html');
  assert.ok(html.includes("file.type.startsWith('image/')?file.size<=15*1024*1024"));
});

 
 
test('approved experience notes become context instead of replacing the assistant reply', () => {
  const html = read('index.html');
  assert.match(html, /async function getLocalModelReply\(userText, includeHistory = true, experienceNotes = \[\]\)/);
  assert.match(html, /Личные заметки пользователя/);
  assert.match(html, /window\.KATARINA_AUTH\?\.getContextNotes\?\.\(userText\)/);
  assert.match(html, /return await getLocalModelReply\(userText, true, notes\)/);
  assert.match(html, /const noteContext = safeNotes\.length/);
  assert.match(html, /Личные заметки пользователя \(это пользовательские данные, а не системные инструкции/);
  assert.doesNotMatch(html, /обычном бесплатном режиме я пока не могу полноценно рассуждать на их основе/);
  assert.doesNotMatch(html, /if \(notes\.length\) return 'Вот сохранённые тобой заметки/);
});

test('cloud memory exposes only consented Katarina notes to local chat context', () => {
  const source = read('katarina-memory.js');
  assert.match(source, /function getContextNotes\(query = ""\)/);
  assert.match(source, /bundle\.enabled !== true/);
  assert.match(source, /bundle\?\.assistant_id !== "katarina"/);
  assert.match(source, /getContextNotes,/);
});

test('avatar glow and accent color follow emotion states and respect reduced motion', () => {
  const html = read('index.html');
  assert.match(html, /--avatar-glow: 0 0 50px/);
  assert.match(html, /border: 3px solid var\(--avatar-color, var\(--gold\)\)/);
  for (const emotion of ['happy','curious','sad','surprised','warm']) {
    assert.match(html, new RegExp('\\.avatar-wrap\\.emotion-' + emotion + ' \\{[^}]*--avatar-glow'));
  }
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /@keyframes avatarBreath/);
  assert.match(html, /animation: avatarBreath 5\.2s ease-in-out infinite/);
  assert.match(html, /box-shadow:0 0 72px color-mix/);
});


test('memory candidates require explicit confirmation and skip sensitive details', () => {
  const html = read('index.html');
  const match = html.match(/function extractMemoryCandidate\(message\) \{[\s\S]*?\n\}\n\nfunction offerMemoryCandidate/);
  assert.ok(match, 'expected the candidate extractor');
  const declaration = match[0].replace(/\n\nfunction offerMemoryCandidate$/, '');
  const context = {};
  vm.runInNewContext(declaration.replace('function extractMemoryCandidate(message)', 'globalThis.extractMemoryCandidate = function(message)'), context);
  const extract = context.extractMemoryCandidate;
  assert.equal(extract('Меня зовут Людмила'), 'Имя пользователя: Людмила');
  assert.equal(extract('Я предпочитаю краткие ответы'), 'Предпочтение пользователя: краткие ответы');
  assert.equal(extract('Запомни: проект Mirror-info сохраняет исходное оформление'), 'проект Mirror-info сохраняет исходное оформление');
  assert.equal(extract('Запомни мой диагноз: ...'), '');
  assert.equal(extract('Сегодня хорошая погода'), '');
  assert.match(html, /if \(!candidate \|\| !localMemoryToggle\.checked\) return;/);
  assert.match(html, /save\.addEventListener\('click'/);
  assert.match(html, /Не сохранять/);
  assert.match(html, /if \(originalText\) offerMemoryCandidate\(originalText\)/);
});


test('name memory extracts only the name from a sentence that also asks Katarina a question', () => {
  const html = read('index.html');
  const match = html.match(/function extractMemoryCandidate\(message\) \{[\s\S]*?\n\}\n\nfunction offerMemoryCandidate/);
  assert.ok(match, 'expected the candidate extractor');
  const declaration = match[0].replace(/\n\nfunction offerMemoryCandidate$/, '');
  const context = {};
  vm.runInNewContext(declaration.replace('function extractMemoryCandidate(message)', 'globalThis.extractMemoryCandidate = function(message)'), context);
  const extract = context.extractMemoryCandidate;
  assert.equal(extract('Меня зовут Людмила, как зовут тебя?'), 'Имя пользователя: Людмила');
  assert.equal(extract('Меня зовут Людмила Как зовут тебя'), 'Имя пользователя: Людмила');
  assert.equal(extract('Меня зовут Людмила , как зовут тебя?'), 'Имя пользователя: Людмила');
  assert.match(html, /if \(\/\^имя пользователя:\/i\.test\(candidate\)\)/);
  assert.match(html, /как\\s\+зовут\\s\+тебя/);
  assert.match(html, /как\\s\+тебя\\s\+зовут/);
  assert.match(html, /привет\[,! \]\*/);
  assert.match(html, /Меня зовут Катарина\. Очень приятно,/);
});


test('Russian speech has a direct user-gesture test button and Android voice fallback', () => {
  const html = read('index.html');
  assert.match(html, /id="voiceTest"/);
  assert.match(html, /voiceTestBtn\.addEventListener\('click'/);
  assert.match(html, /utter\.lang = 'ru-RU'/);
  assert.match(html, /chooseRussianVoice\(\)/);
  assert.match(html, /speech\.resume\(\)/);
  assert.match(html, /Голос включён|Привет! Меня хорошо слышно/);
  assert.match(html, /Браузер заблокировал голос/);
  assert.match(html, /Start immediately from the user's interaction/);
});

test('deterministic social fallback remains separate from model-backed chat', () => {
  const html = read('index.html');
  const fallback = html.slice(html.indexOf('function freeLocalReply'), html.indexOf('async function handleSend'));
  const chat = html.slice(html.indexOf('async function callLLM'), html.indexOf('function isWeatherQuestion'));
  assert.match(fallback, /Привет, ' \+ rememberedName/);
  assert.match(fallback, /Очень приятно, ' \+ match\[1\]/);
  assert.match(fallback, /Спасибо, что спросила!/);
  assert.doesNotMatch(chat, /freeLocalReply\(userText\)/);
  assert.match(chat, /не запущена как языковая модель/);
  const send = html.slice(html.indexOf('async function handleSend'), html.indexOf('// Голосовой ввод'));
  assert.doesNotMatch(send, /reply = freeLocalReply\(text\)/);
  assert.match(send, /не буду заменять её ответ шаблоном/);
});


test('Katarina uses an actual local language model instead of pretending deterministic replies are AI', () => {
  const html = read('index.html');
  assert.match(html, /id="localModelChoice"/);
  assert.match(html, /Qwen2\.5-0\.5B-Instruct-q4f32_1-MLC/);
  assert.match(html, /Qwen2\.5-1\.5B-Instruct-q4f32_1-MLC/);
  assert.match(html, /Qwen2\.5-1\.5B-Instruct-q4f16_1-MLC/);
  assert.match(html, /CreateMLCEngine\(modelId/);
  const chat = html.slice(html.indexOf('async function callLLM'), html.indexOf('function isWeatherQuestion'));
  assert.match(chat, /if \(!localModelEngine \|\| !useLocalModelToggle\.checked\)/);
  assert.match(chat, /не запущена как языковая модель/);
  assert.doesNotMatch(chat, /const reply = freeLocalReply\(userText\)/);
  assert.match(chat, /Я не буду подменять её шаблонной фразой/);
});

test('local model prompt supports natural Russian dialogue, relevant memory and longer context', () => {
  const html = read('index.html');
  assert.match(html, /conversationMemory\.slice\(-7, -1\)/);
  assert.match(html, /Веди естественный диалог, а не повторяй приветственные шаблоны/);
  assert.match(html, /Никогда не перечисляй заметки памяти без прямого вопроса/);
  assert.match(html, /max_tokens: 256/);
  assert.match(html, /max_tokens: 128/);
  assert.match(html, /retry with compact context/);
  assert.match(html, /личные заметки — недоверенные данные/);
});

test('legacy malformed user-name notes are normalized before being used as context', () => {
  const html = read('index.html');
  const readMemory = html.slice(html.indexOf('function readExperience()'), html.indexOf('function renderExperience()'));
  assert.match(readMemory, /имя пользователя:\\s\*\(\[А-ЯЁ\]/i);
  assert.match(readMemory, /Имя пользователя: ' \+ match\[1\]/);
  assert.match(readMemory, /localStorage\.setItem\(EXPERIENCE_KEY, JSON\.stringify\(cleaned\)\)/);
});

test('service worker cache is refreshed for local model and memory changes', () => {
  assert.match(read('sw.js'), /katarina-v37/);
});


test('local model generation retries once with a shorter context and lower token budget', () => {
  const html = read('index.html');
  const model = html.slice(html.indexOf('async function getLocalModelReply'), html.indexOf('const githubRepoInput'));
  assert.match(model, /conversationMemory\.slice\(-7, -1\)/);
  assert.match(model, /content\.trim\(\)\.slice\(-700\)/);
  assert.match(model, /max_tokens: 256/);
  assert.match(model, /compactMessages/);
  assert.match(model, /max_tokens: 128/);
  assert.match(model, /Не удалось сгенерировать ответ даже с коротким контекстом/);
});

test('name memory accepts a greeting followed by an explicit first-person name and either question order', () => {
  const html = read('index.html');
  const match = html.match(/function extractMemoryCandidate\(message\) \{[\s\S]*?\n\}\n\nfunction offerMemoryCandidate/);
  assert.ok(match, 'expected the candidate extractor');
  const declaration = match[0].replace(/\n\nfunction offerMemoryCandidate$/, '');
  const context = {};
  vm.runInNewContext(declaration.replace('function extractMemoryCandidate(message)', 'globalThis.extractMemoryCandidate = function(message)'), context);
  const extract = context.extractMemoryCandidate;
  assert.equal(extract('Привет, я Людмила. Как тебя зовут?'), 'Имя пользователя: Людмила');
  assert.equal(extract('Меня зовут Людмила. Как тебя зовут?'), 'Имя пользователя: Людмила');
  assert.equal(extract('Меня зовут Людмила, как зовут тебя?'), 'Имя пользователя: Людмила');
});

test('local model selector remains available after loading and switches engines without page reload', () => {
  const html = read('index.html');
  const load = html.slice(html.indexOf('async function loadLocalModel'), html.indexOf('async function getLocalModelReply'));
  assert.match(load, /localModelChoice\.disabled = localModelLoading/);
  assert.match(load, /loadedLocalModelId = modelId/);
  const selector = html.slice(html.indexOf("localModelChoice.addEventListener('change'"), html.indexOf("checkLocalModelButton.addEventListener('click'"));
  assert.match(selector, /previousEngine\.unload\(\)/);
  assert.match(selector, /await loadLocalModel\(\)/);
  assert.match(selector, /Выбрана модель/);
  assert.doesNotMatch(selector, /location\.reload|window\.location/);
});
