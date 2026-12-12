const carousel = document.querySelector('.app-carousel');
const track = carousel.querySelector('.app-slides');
const controls = carousel.querySelector('.carousel-controls');
const previous = carousel.querySelector('.carousel-prev');
const next = carousel.querySelector('.carousel-next');
const counter = carousel.querySelector('.carousel-count');
const lastIndex = track.children.length - 1;

function visibleIndex() {
  return Math.min(lastIndex, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
}

function updateControls() {
  const index = visibleIndex();
  const label = `${index + 1} von ${lastIndex + 1}`;
  if (counter.textContent !== label) counter.textContent = label;
  previous.disabled = index === 0;
  next.disabled = index === lastIndex;
}

function showSlide(index) {
  track.scrollTo({ left: index * track.clientWidth });
}

previous.addEventListener('click', () => showSlide(visibleIndex() - 1));
next.addEventListener('click', () => showSlide(visibleIndex() + 1));
carousel.querySelectorAll('[data-demo-slide]').forEach(button => {
  button.addEventListener('click', () => {
    showSlide(Number(button.dataset.demoSlide));
    track.focus({ preventScroll: true });
  });
});
const resultSlide = carousel.querySelector('#app-ergebnis');
const resultIndex = Array.from(track.children).indexOf(resultSlide);
const resultPreview = resultSlide.querySelector('#ergebnis-vorschau');
const videosPreview = resultSlide.querySelector('#videos-vorschau');
const videoTile = resultSlide.querySelector('.result-video-tile');
const videoBack = resultSlide.querySelector('.result-video-back');

function showResultVideos(showVideos) {
  resultPreview.hidden = showVideos;
  videosPreview.hidden = !showVideos;
}

videoTile.addEventListener('click', () => {
  showResultVideos(true);
  videoBack.focus({ preventScroll: true });
});
videoBack.addEventListener('click', () => {
  showResultVideos(false);
  videoTile.focus({ preventScroll: true });
});
videoTile.hidden = false;
document.querySelectorAll('[data-open-result]').forEach(link => {
  link.addEventListener('click', () => {
    showResultVideos(false);
    showSlide(resultIndex);
  });
});
track.addEventListener('scroll', updateControls, { passive: true });
window.addEventListener('resize', updateControls);
controls.hidden = false;
updateControls();
