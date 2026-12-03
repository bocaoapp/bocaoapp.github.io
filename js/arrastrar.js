// Reordenar una lista arrastrando desde un asa (⋮⋮).
// Ratón: se arrastra al momento. Dedo: hay que mantener pulsado el asa un instante (la línea «se levanta» y vibra).
// Al soltar llama a alSoltar(orden), donde orden es la lista de índices originales en su nuevo orden.

const ESPERA_DEDO = 250;  // ms manteniendo pulsado antes de levantar la línea
const MARGEN_SCROLL = 70; // px desde el borde de la pantalla para desplazarse sola

/**
 * @param {HTMLElement} lista  contenedor (ul/ol) cuyos hijos directos son las líneas
 * @param {string} selAsa      selector del asa dentro de cada línea; el asa lleva data-indice
 * @param {(orden:number[]) => void} alSoltar
 */
export function hacerArrastrable(lista, selAsa, alSoltar) {
  if (!lista) return;
  lista.querySelectorAll(selAsa).forEach((asa) => {
    asa.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const linea = asa.closest('li');
      if (!linea || linea.parentElement !== lista) return;
      e.preventDefault();
      const esDedo = e.pointerType !== 'mouse';
      let activo = false, temporizador = null, desplazado = 0, rafScroll = null, ultimoY = e.clientY;
      const yInicio = e.clientY;
      let agarre = 0;

      const empezar = () => {
        activo = true;
        agarre = ultimoY - linea.getBoundingClientRect().top;
        linea.classList.add('arrastrando');
        lista.classList.add('reordenando');
        if (esDedo && navigator.vibrate) navigator.vibrate(15);
      };
      const colocar = () => {
        const arriba = ultimoY - agarre;
        // Intercambiar con la vecina cuando se pasa de su mitad
        let prev = linea.previousElementSibling, next = linea.nextElementSibling;
        while (prev) { const r = prev.getBoundingClientRect(); if (arriba < r.top + r.height / 2) { lista.insertBefore(linea, prev); prev = linea.previousElementSibling; } else break; }
        while (next) { const r = next.getBoundingClientRect(), h = linea.getBoundingClientRect().height; if (arriba + h > r.top + r.height / 2) { lista.insertBefore(next, linea); next = linea.nextElementSibling; } else break; }
        // Que la línea siga al dedo o al ratón
        const natural = linea.getBoundingClientRect().top - desplazado;
        desplazado = arriba - natural;
        linea.style.transform = `translateY(${desplazado}px)`;
      };
      const autoScroll = () => {
        rafScroll = null;
        if (!activo) return;
        const v = ultimoY < MARGEN_SCROLL ? -10 : ultimoY > innerHeight - MARGEN_SCROLL - 90 ? 10 : 0; // 90: botón de guardar
        if (v) { window.scrollBy(0, v); colocar(); rafScroll = requestAnimationFrame(autoScroll); }
      };
      const mover = (ev) => {
        ultimoY = ev.clientY;
        if (!activo) {
          if (esDedo) { if (Math.abs(ev.clientY - yInicio) > 10) terminar(false); return; } // se movió antes de tiempo: no es un arrastre
          if (Math.abs(ev.clientY - yInicio) > 4) empezar(); else return;
        }
        ev.preventDefault();
        colocar();
        if (!rafScroll) rafScroll = requestAnimationFrame(autoScroll);
      };
      const terminar = (aplicar = true) => {
        clearTimeout(temporizador);
        if (rafScroll) cancelAnimationFrame(rafScroll);
        document.removeEventListener('pointermove', mover);
        document.removeEventListener('pointerup', soltar);
        document.removeEventListener('pointercancel', cancelar);
        if (!activo) return;
        activo = false;
        linea.classList.remove('arrastrando'); lista.classList.remove('reordenando');
        linea.style.transform = '';
        if (aplicar) {
          const orden = [...lista.children].map((li) => { const a = li.querySelector(selAsa); return a ? +a.dataset.indice : -1; }).filter((i) => i >= 0);
          if (orden.some((v, k) => v !== k)) alSoltar(orden);
        }
      };
      const soltar = () => terminar(true);
      const cancelar = () => terminar(true);
      document.addEventListener('pointermove', mover, { passive: false });
      document.addEventListener('pointerup', soltar);
      document.addEventListener('pointercancel', cancelar);
      if (esDedo) temporizador = setTimeout(empezar, ESPERA_DEDO);
    });
    asa.addEventListener('contextmenu', (e) => e.preventDefault()); // sin menú al mantener pulsado
  });
}
