// The refund demonstration at the top of the page, the clips and the copy button. The page's HTML
// already shows the demonstration's first state.
const byId = (id) => document.getElementById(id);
const chat = byId('chat');
const inbox = byId('inbox');
const form = byId('decide');
const note = byId('note');
const reject = byId('reject');
const firstState = { 240: { chat: chat.innerHTML, inbox: inbox.innerHTML } };

firstState[60] = {
  chat: `<p class="customer">Refund 60 for order 1042, please.</p>
    <p class="agent new"><b>AI agent</b>Done. I refunded 60 for order 1042.</p>`,
  inbox: `<p class="tag">Done by the agent</p>
    <h3>Nothing needs you</h3>
    <p>60 is under the limit of 100, so the agent sent the refund itself. It is in the conversation’s record.</p>`,
};

const endIntro = () => {
  for (const part of [chat, inbox, form]) part.classList.remove('intro');
};

const show = (amount) => {
  endIntro();
  chat.innerHTML = firstState[amount].chat;
  inbox.innerHTML = firstState[amount].inbox;
  form.hidden = amount !== '240';
  note.value = '';
  reject.disabled = true;
  for (const button of document.querySelectorAll('[data-ask]'))
    button.setAttribute('aria-pressed', String(button.dataset.ask === amount));
};

const decide = (reply, decision, explanation) => {
  endIntro();
  form.hidden = true;
  inbox.innerHTML = `<p class="tag person">${decision}</p><h3>Refund of 240</h3><p>${explanation}</p>
    <p class="actions" style="margin-top:20px"><button class="button plain" type="button">Start again</button></p>`;
  const again = inbox.querySelector('button');
  again.addEventListener('click', () => {
    show('240');
    note.focus();
  });
  again.focus({ preventScroll: true });
  chat.insertAdjacentHTML('beforeend', `<p class="agent new"><b>AI agent</b>${reply}</p>`);
};

for (const button of document.querySelectorAll('[data-ask]'))
  button.addEventListener('click', () => show(button.dataset.ask));

note.addEventListener('input', () => {
  reject.disabled = !note.value.trim();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  decide(
    'Good news: your refund of 240 was approved and processed.',
    'Approved by you',
    'The refund ran once. The audit log keeps your name and the time.',
  );
});

reject.addEventListener('click', () =>
  decide(
    'A teammate reviewed your request and couldn’t approve it. Would you like to speak with a person?',
    'Rejected by you',
    'No money moved. The agent reads your note before it answers the customer.',
  ),
);

byId('copy').addEventListener('click', async ({ currentTarget: button }) => {
  try {
    await navigator.clipboard.writeText(byId('commands').textContent);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Select the text to copy it';
  }
  setTimeout(() => (button.textContent = 'Copy'), 2500);
});

// A clip plays while it is on the screen, unless the visitor paused it or prefers no motion.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clips = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target: video } of entries) {
      if (!isIntersecting) video.pause();
      else if (video.dataset.wanted === 'yes') video.play().catch(() => {});
    }
  },
  { threshold: 0.35 },
);

for (const button of document.querySelectorAll('figure button')) {
  const video = button.previousElementSibling;
  video.dataset.wanted = still ? 'no' : 'yes';
  button.hidden = false;
  video.addEventListener('play', () => (button.textContent = 'Pause'));
  video.addEventListener('pause', () => (button.textContent = 'Play'));
  button.addEventListener('click', () => {
    video.dataset.wanted = video.paused ? 'yes' : 'no';
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
  clips.observe(video);
}

const pictures = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('play');
      pictures.unobserve(target);
    }
  },
  { threshold: 0.6 },
);

for (const picture of document.querySelectorAll('.examples svg')) pictures.observe(picture);
