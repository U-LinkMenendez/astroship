(() => {
  const visor = document.createElement("dialog");
  visor.className = "pande-photo-viewer";
  visor.setAttribute("aria-labelledby", "pande-photo-title");
  visor.innerHTML = `
    <header class="pande-photo-header">
      <h2 id="pande-photo-title"></h2>
      <div class="pande-photo-actions">
        <button type="button" data-photo-zoom>Ampliar</button>
        <button type="button" data-photo-close>Cerrar foto</button>
      </div>
    </header>
    <div class="pande-photo-frame"><img alt=""></div>`;
  document.body.append(visor);

  const title = visor.querySelector("h2");
  const frame = visor.querySelector(".pande-photo-frame");
  const photo = frame.querySelector("img");
  const zoom = visor.querySelector("[data-photo-zoom]");

  function setZoom(expanded) {
    frame.classList.toggle("is-zoomed", expanded);
    zoom.textContent = expanded ? "Foto completa" : "Ampliar";
    frame.scrollLeft = expanded ? (frame.scrollWidth - frame.clientWidth) / 2 : 0;
    frame.scrollTop = expanded ? (frame.scrollHeight - frame.clientHeight) / 2 : 0;
  }

  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-photo-preview]");
    const thumbnail = trigger?.querySelector("img");
    if (!thumbnail || visor.open) return;
    photo.src = thumbnail.currentSrc || thumbnail.src;
    photo.alt = thumbnail.alt;
    title.textContent = thumbnail.alt;
    visor.showModal();
    setZoom(false);
  });

  zoom.addEventListener("click", () => setZoom(!frame.classList.contains("is-zoomed")));
  visor.querySelector("[data-photo-close]").addEventListener("click", () => visor.close());
})();
