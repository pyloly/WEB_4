const CENTER = [42.8746, 74.5698];
const API = 'https://nominatim.openstreetmap.org/search';
const PIN = '<svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

const $ = (id) => document.getElementById(id);
const form = $('search-form');
const input = $('query');
const clearBtn = $('clear');
const list = $('results');
const count = $('count');

const map = L.map('map', { zoomControl: false }).setView(CENTER, 14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© OpenStreetMap'
}).addTo(map);
L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

const pinIcon = L.divIcon({
  className: 'pin-marker',
  html: PIN,
  iconSize: [34, 34],
  iconAnchor: [17, 34],
  popupAnchor: [0, -34]
});

let places = [];
let marker = null;
let meMarker = null;
let meCircle = null;

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function plural(n) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return 'адрес';
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'адреса';
  return 'адресов';
}

function showMessage(text) {
  count.textContent = '';
  list.innerHTML = `<li class="msg">${text}</li>`;
}

function toPlace(r) {
  const parts = r.display_name.split(', ');
  const shift = r.name ? 1 : 2;
  return {
    title: r.name || parts.slice(0, 2).join(', '),
    sub: parts.slice(shift, shift + 2).join(', '),
    lat: +r.lat,
    lon: +r.lon
  };
}

function render() {
  if (!places.length) return showMessage('Ничего не найдено. Попробуйте изменить запрос.');
  count.textContent = `${places.length} ${plural(places.length)}`;
  list.innerHTML = places.map((p, i) => `
    <li data-i="${i}">
      <span class="pin">${PIN}</span>
      <div><b>${esc(p.title)}</b><small>${esc(p.sub)}</small></div>
    </li>`).join('');
}

function select(i) {
  const p = places[i];
  [...list.children].forEach((li, n) => li.classList.toggle('active', n === i));
  if (marker) marker.remove();
  marker = L.marker([p.lat, p.lon], { icon: pinIcon })
    .addTo(map)
    .bindPopup(`<div class="popup"><small>Выбранный адрес</small><b>${esc(p.title)}</b><span>${esc(p.sub)}</span></div>`)
    .openPopup();
  map.flyTo([p.lat, p.lon], 16);
}

async function search(q) {
  q = q.trim();
  if (!q) return;
  showMessage('Ищем...');
  try {
    const url = `${API}?format=jsonv2&limit=5&accept-language=ru&viewbox=74.40,42.97,74.80,42.78&bounded=1&q=${encodeURIComponent(q)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    places = (await res.json()).map(toPlace);
    render();
    if (places.length) select(0);
  } catch (err) {
    showMessage('Не удалось загрузить данные. Проверьте интернет и повторите.');
  }
}

function locate() {
  if (!navigator.geolocation) return alert('Геолокация не поддерживается браузером.');
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const pos = [coords.latitude, coords.longitude];
      if (meMarker) {
        meMarker.remove();
        meCircle.remove();
      }
      meCircle = L.circle(pos, { radius: coords.accuracy, color: '#2a5bd7', weight: 1, fillOpacity: 0.12 }).addTo(map);
      meMarker = L.marker(pos, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [16, 16] }) })
        .addTo(map)
        .bindTooltip('Вы здесь', { permanent: true, direction: 'bottom', className: 'me-label' });
      map.flyTo(pos, 16);
    },
    () => alert('Не удалось определить местоположение. Разрешите доступ к геолокации в браузере.'),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  search(input.value);
});
input.addEventListener('input', () => (clearBtn.hidden = !input.value));
clearBtn.addEventListener('click', () => {
  input.value = '';
  clearBtn.hidden = true;
  input.focus();
});
list.addEventListener('click', (e) => {
  const li = e.target.closest('li[data-i]');
  if (li) select(+li.dataset.i);
});

$('zoom-in').onclick = () => map.zoomIn();
$('zoom-out').onclick = () => map.zoomOut();
$('home').onclick = () => map.flyTo(CENTER, 14);
$('locate-btn').onclick = locate;
$('locate-map').onclick = locate;

showMessage('Введите запрос, чтобы найти адрес.');
