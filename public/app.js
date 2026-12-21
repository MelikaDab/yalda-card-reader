const $ = (selector) => document.querySelector(selector);
const video = $('video');
const sample = {
  poem: 'یوسف گمگشته بازآید به کنعان غم مخور\nکلبهٔ احزان شود روزی گلستان غم مخور',
  printed: '',
  translation: 'Lost Joseph will return to Canaan, do not grieve.\nOne day this house of sorrows will become a rose garden, do not grieve.',
  reflection: 'Hāfez imagines roses growing in the very room where grief once lived. In the days ahead, look for a small sign of return: a familiar voice, a rekindled friendship, or the first stirrings of a wish you had set aside.',
};
let cameraAttempt = 0;
let photo = '';
let code = '';
let pendingCard;
let reading;
let selected;
let commentary = '';
let searching;

function stopCamera() {
  cameraAttempt++;
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
}

function show(screen) {
  if (screen !== 'scanner') stopCamera();
  for (const section of document.querySelectorAll('.screen')) {
    section.hidden = section.id !== screen;
  }
  $(`#${screen} h2`)?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function clearCard() {
  reading = pendingCard = null;
  selected = null;
  commentary = '';
  $('#lookup').reset();
  $('#matches').replaceChildren();
  $('#searchNote').textContent = '';
  photo = '';
  $('#preview').removeAttribute('src');
  $('#editor').reset();
  $('#commentary').open = $('#result details').open = false;
  for (const p of document.querySelectorAll('article p')) p.textContent = '';
}

function start() {
  clearCard();
  show('home');
}

function cameraFallback() {
  stopCamera();
  $('.viewfinder').hidden = true;
  $('#hint').textContent = 'Live preview is unavailable. Allow camera access in your browser, take a photo, or choose one from your library.';
  $('#snap').lastChild.textContent = 'Take a photo';
  $('#snap').disabled = false;
}

async function openCamera() {
  stopCamera();
  clearCard();
  const attempt = cameraAttempt;
  show('scanner');
  $('#hint').textContent = 'Waiting for camera access…';
  $('.viewfinder').hidden = true;
  $('#snap').disabled = true;
  $('#snap').lastChild.textContent = 'Read card';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
    });
    if (attempt !== cameraAttempt) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    video.srcObject = stream;
    $('.viewfinder').hidden = false;
    stream.getVideoTracks()[0].onended = () => {
      if (attempt === cameraAttempt) cameraFallback();
    };
    await video.play();
    if (attempt !== cameraAttempt) return;
    $('#hint').textContent = 'Keep all the text upright and in view. Tilt away from glare.';
    $('#snap').disabled = false;
  } catch {
    if (attempt === cameraAttempt) cameraFallback();
  }
}

function jpeg(source, width, height) {
  if (!width || !height) throw new Error('Empty frame');
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 2200 / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  // The base64 JPEG and its JSON envelope must fit Vercel's 4.5 MB request limit.
  for (const quality of [.92, .8, .65]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= 4_300_000) return data;
  }
  canvas.width = Math.round(canvas.width * .65);
  canvas.height = Math.round(canvas.height * .65);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .8);
}

function cardView(mode, title, message = '') {
  searching?.abort();
  $('#lookup button').disabled = false;
  $('#kind').textContent = reading === sample ? 'Sample reading' : 'Fāl-e Hāfez';
  $('#title').textContent = title;
  $('#status').textContent = message;
  $('#preview').hidden = !photo;
  if (photo) $('#preview').src = photo;
  $('#editor').hidden = mode !== 'edit';
  $('#finder').hidden = mode !== 'search';
  $('#findAgain').hidden = !['retry', 'error', 'result', 'edit'].includes(mode) || reading === sample;
  $('#result').hidden = $('#next').hidden = mode !== 'result';
  $('#waiting').hidden = mode !== 'busy';
  $('#actions').hidden = mode === 'busy';
  $('#retry').hidden = mode !== 'retry';
  $('#retake').hidden = !photo;
  $('#manual').hidden = !['retry', 'error'].includes(mode);
  show('card');
}

function edit(message) {
  const draft = pendingCard?.poem ? pendingCard : reading;
  $('#poem').value = draft?.poem || '';
  $('#printed').value = draft?.printed ?? commentary;
  $('#commentary').open = Boolean($('#printed').value);
  cardView('edit', message ? 'Check the Persian' : 'Enter the verse',
    message || 'Type or paste the Persian exactly as it appears on the card.');
}

function showFinder(matches = null) {
  const list = $('#matches');
  if (matches) {
    list.replaceChildren();
    for (const match of matches) {
      const button = document.createElement('button');
      button.className = 'outline match';
      const label = document.createElement('span');
      label.className = 'accent';
      label.textContent = `Ghazal ${match.number} · Ganjoor`;
      const verse = document.createElement('span');
      verse.lang = 'fa';
      verse.dir = 'rtl';
      verse.textContent = match.opening + (match.excerpt ? `\n… ${match.excerpt}` : '');
      button.append(label, verse);
      button.onclick = () => {
        selected = match;
        submit({ poem: match.poem, printed: commentary });
      };
      list.append(button);
    }
  }
  $('#searchNote').textContent = '';
  const found = list.childElementCount > 0;
  cardView('search', found ? 'Check the opening' : 'Find your poem',
    found ? 'Tap the matching couplet to translate the full Ganjoor poem. Card numbers may differ.'
      : matches ? 'No close match. Try three or four words from a single line.'
        : 'Enter a few words from one line to search all 495 ghazals.');
}

$('#lookup').onsubmit = async event => {
  event.preventDefault();
  const phrase = $('#phrase').value.trim();
  if ((phrase.match(/(?=\p{Script=Arabic})\p{Letter}/gu) || []).length < 4) {
    $('#searchNote').textContent = 'Enter at least four Persian letters.';
    return;
  }
  searching?.abort();
  const request = searching = new AbortController();
  $('#lookup button').disabled = true;
  $('#searchNote').textContent = 'Searching Ganjoor…';
  $('#matches').replaceChildren();
  const timer = setTimeout(() => request.abort('timeout'), 10000);
  try {
    const response = await fetch('/api/search', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phrase }), signal: request.signal,
    });
    if (!response.ok) throw new Error('Search failed');
    const data = await response.json();
    if (!request.signal.aborted) {
      $('#phrase').blur();
      showFinder(data.matches);
    }
  } catch {
    if (!request.signal.aborted || request.signal.reason === 'timeout') {
      $('#searchNote').textContent = 'Search couldn’t reach the reader. Check your connection and retry.';
    }
  } finally {
    clearTimeout(timer);
    if (request === searching) $('#lookup button').disabled = false;
  }
};

function reveal(result) {
  if (result.matches) {
    commentary = result.printed;
    return showFinder(result.matches);
  }
  reading = result;
  if (result.reviewNote) return edit(result.reviewNote);
  $('#source').hidden = !selected;
  if (selected) {
    $('#source').href = `https://ganjoor.net/hafez/ghazal/sh${selected.number}`;
    $('#source').textContent = `Ghazal ${selected.number} · View on Ganjoor ↗`;
  }
  $('#translation').textContent = result.translation;
  $('#fromCard').hidden = !result.printedTranslation;
  $('#printedTranslation').textContent = result.printedTranslation || '';
  $('#readingLabel').textContent = result === sample ? 'A Yalda reflection' : 'A Yalda reflection · AI';
  $('#reflection').textContent = result.reflection;
  $('#original').textContent = result.poem;
  $('#originalPrinted').textContent = result.printed;
  $('#correct').hidden = result === sample;
  $('#result details').open = false;
  cardView('result', 'Your reading');
}

async function submit(card) {
  pendingCard = card;
  cardView('busy', card.image ? 'Finding your poem…' : 'Translating the verse…');
  try {
    if (!code) {
      const status = await fetch('/api/status', { signal: AbortSignal.timeout(15000) });
      if (!(await status.json()).ready) {
        return cardView('retry', 'Live readings aren’t set up yet', 'You can still search the poems or try the sample reading from the start screen.');
      }
      $('#unlock').showModal();
      $('#code').focus();
      return;
    }
    const response = await fetch('/api/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Yalda-Code': code },
      body: JSON.stringify(card),
      signal: AbortSignal.timeout(75_000),
    });
    if (response.status === 413) {
      return cardView('error', 'Photo too large', 'Retake the card or upload a smaller photo.');
    }
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401) code = '';
      cardView('retry', 'Couldn’t read the card', data.error);
      return;
    }
    pendingCard = null;
    reveal(data);
  } catch {
    cardView('retry', 'Connection interrupted', 'Check your internet connection and try again.');
  }
}

$('#access').onsubmit = event => {
  event.preventDefault();
  code = $('#code').value;
  $('#unlock').close();
};
$('#unlock').onclose = () => {
  $('#code').value = '';
  if (code) submit(pendingCard);
  else cardView('retry', 'Reading paused', 'Enter the private code to continue.');
};
$('#retry').onclick = () => submit(pendingCard);
$('#snap').onclick = () => {
  if (!video.srcObject) return $('#native').click();
  try {
    photo = jpeg(video, video.videoWidth, video.videoHeight);
    submit({ image: photo });
  } catch {
    cameraFallback();
  }
};
for (const input of document.querySelectorAll('[type=file]')) {
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    clearCard();
    cardView('busy', 'Preparing your photo…');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      photo = jpeg(image, image.naturalWidth, image.naturalHeight);
      submit({ image: photo });
    } catch {
      cardView('error', 'Couldn’t open this photo', 'Go back and choose a JPEG or PNG, or enter the verse by hand.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };
}
$('#editor').onsubmit = event => {
  event.preventDefault();
  const poem = $('#poem').value.trim();
  const printed = $('#printed').value.trim();
  if (!/\p{Script=Arabic}/u.test(poem) || /\[…\]/.test(poem + printed)) {
    $('#status').textContent = 'Enter the Persian verse and replace any […] marks with the words on your card.';
    return;
  }
  if (poem !== selected?.poem) selected = null;
  commentary = printed;
  submit({ poem, printed });
};
$('#correct').onclick = () => edit('Correct any misread words to update the translation and reflection.');
$('#open').onclick = $('#retake').onclick = openCamera;
$('#next').onclick = () => photo ? openCamera() : start();
$('#sample').onclick = () => reveal(sample);
$('#how').onclick = () => $('#guide').showModal();
for (const button of document.querySelectorAll('.close')) button.onclick = () => button.closest('dialog').close();
for (const button of document.querySelectorAll('[data-home]')) button.onclick = start;
for (const button of document.querySelectorAll('[data-upload]')) button.onclick = () => $('#file').click();
for (const button of document.querySelectorAll('[data-search]')) {
  button.onclick = () => showFinder();
}
for (const button of document.querySelectorAll('[data-type]')) {
  button.onclick = () => {
    if (pendingCard?.poem) return edit('Check the words and try again.');
    edit();
  };
}
window.addEventListener('pagehide', stopCamera);
window.addEventListener('pageshow', () => {
  if (!$('#scanner').hidden && !video.srcObject) cameraFallback();
});
