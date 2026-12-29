/** DNAZAROV STUDIO introsi: ikkala o'yinda bir xil. `ready` bajarilmaguncha ekran ochilmaydi. */
export function intro(ready: Promise<unknown>) {
  const lang = new URLSearchParams(location.search).get('l');
  const [tap, wait] = lang === 'en' ? ['Tap to start', 'Loading…'] : lang === 'ru' ? ['Нажмите, чтобы начать', 'Загрузка…'] : ['Boshlash uchun bosing', 'Yuklanmoqda…'];
  const css = document.createElement('style');
  css.textContent = `
#intro{position:fixed;inset:0;z-index:999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:radial-gradient(circle,#1b1d22,#040405 70%);color:#cfd3da;font:14px system-ui,sans-serif;transition:opacity .9s;cursor:pointer}
#intro .logo{position:relative;width:min(640px,80vw);opacity:0}
#intro img{width:100%;max-height:60vh;object-fit:contain;display:block}
#intro .shine{position:absolute;inset:0;background:linear-gradient(105deg,transparent 40%,#fff 50%,transparent 60%) -150% 0/250% 100% no-repeat;-webkit-mask:url(/studio.webp) center/contain no-repeat;mask:url(/studio.webp) center/contain no-repeat}
#intro.play .logo{animation:in 2.6s .5s cubic-bezier(.2,.7,.2,1) forwards}
#intro.play .shine{animation:shine 1.2s 1.9s ease-in-out}
#intro.play{animation:flash .5s 1.4s}
@keyframes in{0%{opacity:0;transform:scale(1.5);filter:blur(18px) brightness(.2)}35%{opacity:1;transform:scale(1);filter:blur(0) brightness(1.6)}100%{opacity:1;transform:scale(1.05);filter:brightness(1)}}
@keyframes shine{to{background-position:250% 0}}
@keyframes flash{30%{background-color:#3a3d45}}`;
  const el = document.createElement('div');
  el.id = 'intro';
  el.innerHTML = `<div class="logo"><img src="/studio.webp" alt="DNAZAROV STUDIO"><div class="shine"></div></div><p></p>`;
  document.head.append(css);
  document.body.append(el);
  const text = el.querySelector('p')!, sound = new Audio('/intro.mp3');
  let played: Promise<void> | null = null;
  const start = () => {
    if (played) return;
    el.classList.add('play'); text.textContent = wait;
    played = new Promise((r) => setTimeout(r, 4200));
    // yuklash uzoq cho'zilib ketsa ham 25 soniyadan keyin ochiladi
    void Promise.all([played, Promise.race([ready.catch(() => {}), new Promise((r) => setTimeout(r, 25_000))])]).then(() => {
      el.style.opacity = '0'; el.style.pointerEvents = 'none'; setTimeout(() => el.remove(), 900);
    });
  };
  // Brauzer ovozni teginishsiz bermasa, "bosing" deb so'raymiz.
  sound.play().then(start, () => { text.textContent = tap; el.onclick = () => { void sound.play().catch(() => {}); start(); }; });
}
