/* Кабинет покупателя — прототип.
   Данные: data/order.json. Состояния переключаются селектом в шапке. */

const STATE = {
  processing: {
    key: "processing",
    badge: { text: "Обрабатывается", cls: "" },
    stepIndex: 1, // 0-based: 0 Получена, 1 Подбор товаров, 2 Предложение, 3 Оплата, 4 Отгрузка
    action: null,
    payment: {
      badge: "Не оплачено",
      cls: "badge--muted",
      text: "Оплата станет доступна после того, как мы подготовим предложение и счёт. Пока ничего делать не нужно."
    },
    totalNote:
      "Итог рассчитан по 9 подобранным позициям. Позиция 10 ещё подбирается — после её оценки сумма может измениться. Мы пришлём уведомление, когда предложение будет готово.",
    invoiceEnabled: false,
    invoiceHint: "Счёт появится после завершения подбора."
  },
  action: {
    key: "action",
    badge: { text: "Нужно ваше действие", cls: "badge--warn" },
    stepIndex: 2,
    action: {
      title: "Подтвердите предложение",
      text:
        "Мы подобрали 9 из 10 позиций и подготовили счёт. Проверьте предложение и подтвердите его — после этого заявка перейдёт к оплате. Позиция 10 пока в подборе."
    },
    payment: {
      badge: "Ожидает подтверждения",
      cls: "badge--muted",
      text: "Оплата откроется после подтверждения предложения."
    },
    totalNote:
      "Итог по 9 оценённым позициям. Позиция 10 ещё подбирается — сумма может измениться после её оценки.",
    invoiceEnabled: true,
    invoiceHint: "Учебный счёт. Не для реальных платежей."
  },
  ready: {
    key: "ready",
    badge: { text: "Счёт готов к оплате", cls: "" },
    stepIndex: 3,
    action: null,
    payment: {
      badge: "Не оплачено",
      cls: "badge--warn",
      text: "Счёт сформирован. Оплатите его удобным способом — после поступления оплаты мы начнём отгрузку."
    },
    totalNote:
      "Итог по 9 оценённым позициям. Позиция 10 ещё подбирается — после её оценки мы выставим дополнение к счёту.",
    invoiceEnabled: true,
    invoiceHint: "Учебный счёт. Не для реальных платежей."
  },
  paid: {
    key: "paid",
    badge: { text: "Оплачено, готовим отгрузку", cls: "badge--ok" },
    stepIndex: 4,
    action: null,
    payment: {
      badge: "Оплачено",
      cls: "badge--ok",
      text: "Оплата получена. Мы комплектуем заказ и передадим его в доставку."
    },
    totalNote:
      "Итог по 9 оценённым позициям. Позиция 10 всё ещё в подборе — она не включена в оплаченную сумму.",
    invoiceEnabled: true,
    invoiceHint: "Учебный счёт. Не для реальных платежей."
  },
  completed: {
    key: "completed",
    badge: { text: "Заявка завершена", cls: "badge--ok" },
    stepIndex: 4,
    action: null,
    payment: {
      badge: "Оплачено",
      cls: "badge--ok",
      text: "Заказ оплачен и отгружен. Спасибо за обращение!"
    },
    totalNote:
      "Итог по 9 оценённым позициям. Позиция 10 не вошла в эту заявку.",
    invoiceEnabled: true,
    invoiceHint: "Учебный счёт. Не для реальных платежей."
  }
};

const STEPS = [
  { label: "Получена", desc: "Заявка зарегистрирована" },
  { label: "Подбор товаров", desc: "Сотрудники подбирают поставщиков" },
  { label: "Предложение готово", desc: "Счёт сформирован, нужно подтверждение" },
  { label: "Оплата", desc: "Ожидаем поступление оплаты" },
  { label: "Отгрузка", desc: "Комплектуем и передаём в доставку" }
];

let order = null;
let currentStateKey = "processing";

/* ---------- Утилиты ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function formatMoney(kopecks) {
  if (kopecks == null) return null;
  const rub = kopecks / 100;
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(rub);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plural(n, forms) {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return forms[0];
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return forms[1];
  return forms[2];
}

/* ---------- Загрузка данных ---------- */
async function loadOrder() {
  const res = await fetch("data/order.json", { cache: "no-store" });
  if (!res.ok) throw new Error("Не удалось загрузить данные заявки");
  return res.json();
}

/* ---------- Рендер шапки ---------- */
function renderHead(state) {
  $("#orderNumber").textContent = order.number;
  $("#orderSummary").textContent =
    `${order.processedCount} из ${order.totalCount} позиций подобрано`;

  const badge = $("#statusBadge");
  badge.textContent = state.badge.text;
  badge.className = "badge " + (state.badge.cls || "");

  const btn = $("#downloadInvoice");
  btn.disabled = !state.invoiceEnabled;
  $("#invoiceHint").textContent = state.invoiceHint;
}

/* ---------- Баннер действия ---------- */
function renderAction(state) {
  const banner = $("#actionBanner");
  if (!state.action) {
    banner.hidden = true;
    return;
  }
  banner.hidden = false;
  $("#actionTitle").textContent = state.action.title;
  $("#actionText").textContent = state.action.text;
}

/* ---------- Степпер ---------- */
function renderStepper(state) {
  const ol = $("#stepper");
  ol.innerHTML = STEPS.map((step, i) => {
    let cls = "step";
    if (i < state.stepIndex) cls += " step--done";
    else if (i === state.stepIndex) cls += " step--current";

    const mark = i < state.stepIndex ? "✓" : i + 1;
    return `
      <li class="${cls}" aria-current="${i === state.stepIndex ? "step" : "false"}">
        <span class="step__dot" aria-hidden="true">${mark}</span>
        <span class="step__label">${escapeHtml(step.label)}</span>
        <span class="step__desc">${escapeHtml(step.desc)}</span>
      </li>`;
  }).join("");

  const next = STEPS[state.stepIndex + 1];
  $("#nextStep").textContent = next
    ? `Следующий шаг: ${next.label.toLowerCase()} — ${next.desc.toLowerCase()}.`
    : "Все этапы пройдены.";
}

/* ---------- Оплата ---------- */
function renderPayment(state) {
  const badge = $("#paymentBadge");
  badge.textContent = state.payment.badge;
  badge.className = "badge " + state.payment.cls;
  $("#paymentText").textContent = state.payment.text;
}

/* ---------- Итог ---------- */
function renderTotal(state) {
  $("#totalSum").textContent = formatMoney(order.totalKopecks);

  const matched = order.items.filter((i) => i.status === "matched").length;
  const pending = order.items.filter((i) => i.status === "pending").length;
  $("#totalBreakdown").textContent =
    `${matched} ${plural(matched, ["позиция", "позиции", "позиций"])} с ценой` +
    (pending ? ` · ${pending} ${plural(pending, ["позиция", "позиции", "позиций"])} без цены` : "");

  $("#totalNote").textContent = state.totalNote;
}

/* ---------- Товары: таблица ---------- */
function itemRowHtml(item, idx) {
  const isPending = item.status === "pending";

  const qty = `${item.quantity} ${escapeHtml(item.unit)}`;
  const price = isPending ? null : formatMoney(item.unitPriceKopecks);
  const sum = isPending ? null : formatMoney(item.lineTotalKopecks);

  const supplierBlock = isPending
    ? `<span class="pending-label">Ожидает подбора</span>`
    : `<span class="name-supplier"><span class="name-arrow" aria-hidden="true">→</span>${escapeHtml(item.supplierName)}</span>
       <span class="sku">Артикул поставщика: ${escapeHtml(item.supplierSku)}</span>`;

  const etaBlock = isPending
    ? `<span class="eta eta--unknown">Срок уточняется</span>`
    : `<span class="eta">${escapeHtml(item.shippingEta)}</span>`;

  return `
    <tr class="${isPending ? "row--pending" : ""}">
      <td class="col-num">${idx + 1}</td>
      <td>
        <span class="name-client">${escapeHtml(item.clientName)}</span>
        ${supplierBlock}
      </td>
      <td class="col-qty">${qty}</td>
      <td class="col-price">${price ? price : `<span class="pending-value">—</span>`}</td>
      <td class="col-sum">${sum ? sum : `<span class="pending-value">—</span>`}</td>
      <td class="col-eta">${etaBlock}</td>
    </tr>`;
}

function renderItemsTable() {
  $("#itemsBody").innerHTML = order.items.map(itemRowHtml).join("");
}

/* ---------- Товары: мобильные карточки ---------- */
function renderItemsMobile() {
  const ul = $("#itemsMobile");
  ul.innerHTML = order.items.map((item, idx) => {
    const isPending = item.status === "pending";
    const price = isPending ? "—" : formatMoney(item.unitPriceKopecks) + " ₽";
    const sum = isPending ? "—" : formatMoney(item.lineTotalKopecks) + " ₽";
    const eta = isPending ? "Срок уточняется" : item.shippingEta;

    const supplierHtml = isPending
      ? `<span class="pending-label">Ожидает подбора</span>`
      : `<span class="name-arrow" aria-hidden="true">→</span> ${escapeHtml(item.supplierName)}`;

    return `
      <li class="${isPending ? "row--pending" : ""}">
        <div class="m-item__num">Позиция ${idx + 1}</div>
        <div class="m-item__client">${escapeHtml(item.clientName)}</div>
        <div class="m-item__supplier">${supplierHtml}</div>
        <dl class="m-item__grid">
          <div><dt>Количество</dt><dd>${item.quantity} ${escapeHtml(item.unit)}</dd></div>
          <div><dt>Цена</dt><dd>${price}</dd></div>
          <div><dt>Сумма</dt><dd>${sum}</dd></div>
          <div><dt>Отгрузка</dt><dd class="eta">${escapeHtml(eta)}</dd></div>
        </dl>
      </li>`;
  }).join("");
}

/* ---------- Реквизиты ---------- */
function renderRequisites() {
  const p = order.payer;
  const rows = [
    ["Покупатель и плательщик", p.name],
    ["ИНН", p.inn],
    ["КПП", p.kpp],
    ["Адрес", p.address],
    ["Электронная почта", p.email]
  ];
  $("#requisites").innerHTML = rows
    .map(
      ([label, value]) =>
        `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
    )
    .join("");
  $("#fictionalNote").textContent = p.note;
}

/* ---------- Применение состояния ---------- */
function applyState(key) {
  currentStateKey = STATE[key] ? key : "processing";
  const state = STATE[currentStateKey];

  renderHead(state);
  renderAction(state);
  renderStepper(state);
  renderPayment(state);
  renderTotal(state);
}

/* ---------- Скачивание счёта ---------- */
function bindInvoiceDownload() {
  $("#downloadInvoice").addEventListener("click", () => {
    const state = STATE[currentStateKey];
    if (!state.invoiceEnabled) return;

    const a = document.createElement("a");
    a.href = order.invoice.url;
    a.download = order.invoice.filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
}

/* ---------- Инициализация ---------- */
async function init() {
  try {
    order = await loadOrder();

    renderItemsTable();
    renderItemsMobile();
    renderRequisites();

    const select = $("#stateSelect");
    select.addEventListener("change", (e) => applyState(e.target.value));

    applyState(select.value);
    bindInvoiceDownload();
  } catch (err) {
    console.error(err);
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<div class="banner banner--action" style="margin:16px">
        <strong>Не удалось загрузить данные заявки.</strong>
        <p>Откройте прототип через веб-сервер (например, <code>npx serve</code>), а не напрямую как файл.</p>
      </div>`
    );
  }
}

document.addEventListener("DOMContentLoaded", init);