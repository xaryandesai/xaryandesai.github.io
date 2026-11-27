(() => {

  const name = document.querySelector('.copy-article');
  const chief = document.querySelector('.byline-chief');
  const box = name?.querySelector('.insp');
  if (name && chief && box) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const inspect = () => {
      const bounds = name.getBoundingClientRect();
      box.querySelector('b').textContent = `${Math.round(bounds.width + 12)} × ${Math.round(bounds.height + 8)}`;
      box.classList.remove('on');
      if (!reduced) void box.offsetWidth;
      box.classList.add('on');
      chief.classList.add('in');
    };
    name.addEventListener('pointerenter', inspect);
    name.addEventListener('focus', inspect);
    name.addEventListener('click', inspect);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        inspect();
        observer.disconnect();
      });
      observer.observe(name);
    } else inspect();
    addEventListener('resize', () => {
      if (box.classList.contains('on')) inspect();
    });
  }

  const button = document.querySelector('.copy-article');
  const status = document.querySelector('.essay-status');
  if (!button || !status) return;
  button.addEventListener('click', async () => {
    const url = document.querySelector('link[rel="canonical"]').href;
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Article link copied.';
    } catch {
      status.textContent = `Copy this link: ${url}`;
    }
  });
})();
