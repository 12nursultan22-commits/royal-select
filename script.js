import { DEFAULT_PRODUCTS, DEFAULT_REVIEWS } from "./data.js";
import { firebaseConfig } from "./firebase-config.js";

// ЗАМЕНИТЕ на свой номер WhatsApp: только цифры, с кодом страны, без «+»
const WHATSAPP_NUMBER = "77758606286";

const waLink = (text) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => Number(n || 0).toLocaleString("ru-RU").replace(/ |,/g, " ") + " ₸";

// Разрешаем только картинки (сжатые в админке) или ссылки https
const safeImg = (src) => typeof src === "string" && /^(data:image\/(jpeg|png|webp);base64,|https:\/\/)/.test(src);

// Объёмы: «EDP · 100 мл» → на кнопке «100 мл»
const shortVolume = (v) => (String(v).match(/\d+[.,]?\d*\s*(мл|ml)/i) || [v])[0];
// «100» → «100 мл»
const withMl = (v) => (/^\s*\d+([.,]\d+)?\s*$/.test(String(v ?? "")) ? `${String(v).trim()} мл` : String(v ?? "").trim());
const hasTwo = (p) => p.volume2 && p.price2;
const orderName = (p, volume) => `${p.brand} ${p.name}${volume ? `, ${volume}` : ""}`;
// Ссылки WhatsApp с готовым сообщением
function orderLink(p, volume, price) {
  const name = orderName(p, volume);
  return waLink(p.inStock === false
    ? `Здравствуйте! Подскажите, когда будет в наличии: ${name}?`
    : `Здравствуйте! Хочу заказать: ${name}${price ? ` — ${money(price)}` : ""}`);
}
function preorderLink(p) {
  const vol = withMl(p.preorderVolume);
  return waLink(`Здравствуйте! Хочу оформить предзаказ полного флакона: ${p.brand} ${p.name}${vol ? `, ${vol}` : ""}${p.preorderPrice ? ` — ${money(p.preorderPrice)}` : ""}`);
}
function variantsHtml(p) {
  if (!hasTwo(p)) return `<p class="product__meta">${esc(p.volume)}</p>`;
  const opt = (v, price, on) =>
    `<button type="button" class="vol${on ? " active" : ""}" data-volume="${esc(v)}" data-price="${Number(price) || 0}">${esc(shortVolume(v))}</button>`;
  const ml = (v) => parseFloat(String(shortVolume(v)).replace(",", ".")) || 0;
  const a = opt(p.volume, p.price, true), b = opt(p.volume2, p.price2, false);
  // Меньший объём слева, выбран по умолчанию основной
  return `<div class="product__vols">${ml(p.volume2) < ml(p.volume) ? b + a : a + b}</div>`;
}

// ---------- Ароматы ----------
let products = DEFAULT_PRODUCTS;
let filter = "all";
let search = "";
const productsEl = document.getElementById("products");
const emptyEl = document.getElementById("emptyProducts");

function renderProducts() {
  const q = search.trim().toLowerCase();
  const shown = products.filter((p) =>
    (filter === "all" || (filter === "hit" ? p.hit : p.category === filter)) &&
    (!q || `${p.brand} ${p.name}`.toLowerCase().includes(q)));
  productsEl.innerHTML = shown.map((p) => `
    <article class="product${p.hit ? " product--hit" : ""}${p.inStock === false ? " product--out" : ""}">
      ${p.hit ? '<span class="product__hit">Хит продаж</span>' : ""}
      <div class="product__img">${safeImg(p.image)
        ? `<img src="${esc(p.image)}" alt="${esc(`${p.brand} ${p.name}`)}" loading="lazy">`
        : '<img class="product__ph" src="images/logo.png" alt="">'}</div>
      <p class="product__brand">${esc(p.brand)}</p>
      <h3 class="product__name">${esc(p.name)}</h3>
      ${variantsHtml(p)}
      <p class="product__price">${p.inStock === false ? "Нет в наличии" : money(p.price)}</p>
      <a href="${esc(orderLink(p, p.volume, p.price))}" target="_blank" rel="noopener" class="product__btn" data-product="${esc(`${p.brand} ${p.name}`)}" data-out="${p.inStock === false ? 1 : ""}">${p.inStock === false ? "Уточнить" : "Заказать"}</a>
      ${p.preorder ? `<div class="preorder">
        <p class="preorder__title">Полный флакон${p.preorderVolume ? ` ${esc(withMl(p.preorderVolume))}` : ""} — предзаказ</p>
        <p class="preorder__price">${p.preorderPrice ? money(p.preorderPrice) : "Цена по запросу"}</p>
        <a href="${esc(preorderLink(p))}" target="_blank" rel="noopener" class="preorder__btn">Предзаказ</a>
      </div>` : ""}
    </article>`).join("");
  emptyEl.hidden = shown.length > 0;
}

document.querySelectorAll(".chip").forEach((chip) =>
  chip.addEventListener("click", () => {
    document.querySelector(".chip.active")?.classList.remove("active");
    chip.classList.add("active");
    filter = chip.dataset.filter;
    renderProducts();
  }));
document.getElementById("search").addEventListener("input", (e) => {
  search = e.target.value;
  renderProducts();
});

// ---------- Отзывы ----------
let reviews = DEFAULT_REVIEWS;
function renderReviews() {
  const shown = reviews.filter((r) => r.visible !== false);
  // Нет опубликованных отзывов — прячем раздел и пункт меню
  document.getElementById("reviews").hidden = shown.length === 0;
  document.querySelector('.nav a[href="#reviews"]').hidden = shown.length === 0;
  document.getElementById("reviewsList").innerHTML = shown
    .map((r) => `
      <blockquote class="review">
        <p class="review__stars">★★★★★</p>
        <p>«${esc(r.text)}»</p>
        <cite>${esc(r.name)}${r.perfume ? `<span>${esc(r.perfume)}</span>` : ""}</cite>
      </blockquote>`).join("");
}

renderProducts();
renderReviews();

// Если подключена админ-панель — берём актуальные данные из базы
if (firebaseConfig.apiKey) {
  import("./firebase.js")
    .then(async ({ list }) => {
      const [p, r] = await Promise.all([list("products"), list("reviews")]);
      if (p.length) { products = p; renderProducts(); }
      if (r.length) { reviews = r; renderReviews(); }
    })
    .catch((err) => console.warn("Не удалось загрузить данные из Firebase:", err));
}

// ---------- Меню на телефоне ----------
const burger = document.querySelector(".burger");
const nav = document.querySelector(".nav");
burger.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
nav.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    nav.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }));

// Выбор объёма: меняет цену и сообщение для WhatsApp
productsEl.addEventListener("click", (e) => {
  const vol = e.target.closest(".vol");
  if (!vol) return;
  const card = vol.closest(".product");
  card.querySelector(".vol.active")?.classList.remove("active");
  vol.classList.add("active");
  const order = card.querySelector(".product__btn");
  const p = products.find((x) => `${x.brand} ${x.name}` === order.dataset.product);
  if (p) order.href = orderLink(p, vol.dataset.volume, vol.dataset.price);
  if (!card.classList.contains("product--out"))
    card.querySelector(".product__price").textContent = money(vol.dataset.price);
});

// Кнопки «Заказать» и «Предзаказ» вне карточек
const WA_TEXT = {
  order: "Здравствуйте! Хочу сделать заказ.",
  preorder: "Здравствуйте! Хочу оформить предзаказ полного флакона: ",
};
document.querySelectorAll("[data-wa]").forEach((a) => { a.href = waLink(WA_TEXT[a.dataset.wa]); });

// Плавающая кнопка WhatsApp
document.getElementById("waButton").href = waLink("Здравствуйте! Хочу проконсультироваться по ароматам.");

document.getElementById("year").textContent = new Date().getFullYear();
