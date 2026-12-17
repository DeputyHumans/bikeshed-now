// SPDX-License-Identifier: Apache-2.0
// The scenes a design's page shows it in: a landing page, a dashboard, a phone app, posts and ads, an email and printed documents, all script-free (SPEC §25).

import { escapeAttr, escapeText } from "../html";
import type { Specimen } from "./specimen";

/**
 * Each scene is a whole piece of work worn in the design, in its own words
 * from `specimen.json` and neutral ones where it has none: what a reader would
 * build in it, at a size they would build it. Nothing in a scene goes anywhere
 * or runs: its buttons are `type="button"`, its links are buttons drawn as
 * links, and its controls are a labelled group, never a `<form>`. Every word
 * that would otherwise be invented (whose words a quote is, a street address,
 * a photograph) is a bracketed placeholder; people are made up, and addresses
 * are `example.com`.
 *
 * The stylesheet (SCENES_CSS) reads the vocabulary alone. The page's own
 * stylesheet gives every interactive element its states and every tooltip its
 * place (preview.ts).
 */

const t = escapeText;

/** Line icons, drawn by the stylesheet in the ink around them. */
const ICONS = {
  home: `<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/>`,
  orders: `<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>`,
  people: `<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.8 3 2.6 3.5 5.2"/>`,
  invoices: `<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>`,
  reports: `<path d="M5 20V11M11 20V5M17 20v-7M3 20h18"/>`,
  settings: `<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>`,
  search: `<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.4-4.4"/>`,
  bell: `<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>`,
  help: `<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.6v.4M12 17.2h.01"/>`,
  user: `<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.2-6.5 8-6.5s7 2.1 8 6.5"/>`,
  bag: `<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>`,
  sort: `<path d="M8 10l4 4 4-4"/>`,
} as const;

export const icon = (name: keyof typeof ICONS) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

/** A tooltip: named by its trigger's `aria-describedby`, shown by the stylesheet on hover and on keyboard focus. */
export const tip = (id: string, text: string) => `<span class="tip" role="tooltip" id="${id}">${t(text)}</span>`;

/** What a scene is drawn from: the design's words, its name, and which of its pictures it has. */
export interface SceneContext {
  s: Specimen;
  name: string;
  /** No accent gradient of its own: a post is the second colour, and its words are that colour's ink. */
  plainAccent: boolean;
  /** It has a logo drawn for the band. */
  bandLogo: boolean;
}

const logoLabel = (s: Specimen) => escapeAttr(`${s.business} sample logo`);
/** The logo on the band, or on the paper. */
const bandLogo = (s: Specimen) => `<span class="logo-chip" role="img" aria-label="${logoLabel(s)}"></span>`;
const paperLogo = (s: Specimen) => `<span class="logo-small" role="img" aria-label="${logoLabel(s)}"></span>`;

/** Made-up people and dates for the rows a business's work makes. */
const PEOPLE = ["Sam Rivera", "Priya Natarajan", "Tomás Ortega", "Mei Lin"];
const DATES = ["Mar 14", "Mar 12", "Mar 9", "Mar 2"];
const STATUS = [["paid", "Paid"], ["due", "Due"], ["late", "Overdue"], ["paid", "Paid"]] as const;
const status = (i: number) => `<span class="status ${STATUS[i % 4][0]}">${STATUS[i % 4][1]}</span>`;

/**
 * A 4:5 post in the design. With no accent gradient of its own, it is the
 * second colour, and says so to the stylesheet. The poster's post is smaller
 * than any a design draws its accent for, so the art it keeps for a post's
 * foot reaches the byline there: that one is drawn without it.
 */
export function socialPost(s: Specimen, plainAccent: boolean, byline = true): string {
  return `<div class="social${plainAccent ? " plain" : ""}"><span class="logo-chip" role="img" aria-label="${logoLabel(s)}"></span><p class="big">${t(s.headline)}</p>${byline ? `<p class="small">${t(s.business)}</p>` : ""}</div>`;
}

/** A panel's opening: what it shows, and that everything in it answers a pointer and the keyboard. */
const head = (id: string, title: string, intro: string) => `<div class="panel-head"><h2 id="${id}-title">${t(title)}</h2><p class="intro">${t(intro)}</p></div>`;

/**
 * A landing page: its nav, a hero on the band with its call to action and
 * what the order comes to, what it offers beside a photograph's place, a pull
 * quote whose speaker is a placeholder, a band asking for the call, and a
 * footer. Not a grid of feature cards and not three steps (D-34): one offer,
 * set as an editorial spread.
 */
export function landingScene(c: SceneContext): string {
  const { s } = c;
  const items = s.items.map((i) => `<li><span>${t(i.label)}</span><span class="amt">${t(i.amount)}</span></li>`).join("");
  return [
    head("landing", "Landing page", `A landing page for ${s.business}, made in ${c.name}. Point at anything, or move through it with Tab.`),
    `<div class="stage"><div class="site frame" id="landing-page">`,
    `<div class="site-nav"><p class="site-brand">${paperLogo(s)}<span>${t(s.business)}</span></p><div class="site-links" role="group" aria-label="Pages"><button type="button" class="lnk quiet">Services</button><button type="button" class="lnk quiet">Prices</button><button type="button" class="lnk quiet">About</button></div><button type="button" class="btn ghost">Contact</button></div>`,
    `<div class="site-hero on-band" id="landing-hero"><div class="site-words"><h3 class="big">${t(s.headline)}</h3><p class="lede">${t(s.tagline)}</p><div class="actions"><button type="button" class="btn solid">${t(s.cta)}</button><button type="button" class="btn ghost">See the prices</button></div></div>`,
    `<div class="site-card"><p class="label">${t(s.figureLabel)}</p><p class="figure">${t(s.figure)}</p><ul class="lines">${items}</ul></div></div>`,
    `<div class="site-offer" id="landing-offer"><div class="photo"><span>[Photograph of your work]</span></div><div><h3>What we do</h3><p>${t(s.paragraph)}</p><ul class="price-list">${items}</ul></div></div>`,
    `<blockquote class="site-quote" id="landing-quote"><p>${t(s.quote)}</p><footer>[Name, and what they do]</footer></blockquote>`,
    `<div class="site-cta on-band"><p class="big">Questions first? Write to hello@example.com.</p><button type="button" class="btn solid">${t(s.cta)}</button></div>`,
    `<div class="site-foot"><p class="site-brand">${paperLogo(s)}<span>${t(s.business)}</span></p><p>[Street address] · hello@example.com · 555-0134</p><p class="foot-links"><button type="button" class="lnk quiet">Privacy</button><button type="button" class="lnk quiet">Terms</button></p></div>`,
    `</div></div>`,
  ].join("");
}

const WEEKS = [["Feb 3", 14], ["Feb 10", 22], ["Feb 17", 18], ["Feb 24", 30], ["Mar 3", 26], ["Mar 10", 36]] as const;

/**
 * A bar chart whose bars a reader can point at or tab to: each is named for
 * its week and gives its value in a tooltip, shown in the lane kept clear
 * above the tallest bar, so it covers nothing.
 */
function barChart(): string {
  const max = Math.max(...WEEKS.map(([, v]) => v));
  const cols = WEEKS.map(([week, v], i) => {
    const id = `dash-bar-${i + 1}`;
    const name = week.startsWith("Feb") ? `Week of February ${week.slice(4)}` : `Week of March ${week.slice(4)}`;
    return `<div class="col"><span class="bar${i === WEEKS.length - 1 ? " now" : ""}" tabindex="0" role="img" aria-label="${name}" aria-describedby="${id}" style="height:${Math.round((v / max) * 70)}%">${tip(id, `${v} orders`)}</span><span class="x" aria-hidden="true">${week}</span></div>`;
  }).join("");
  return `<div class="chart" id="dash-orders"><h4>Orders by week</h4><div class="plot" role="group" aria-label="Orders by week, the last six weeks">${cols}</div></div>`;
}

function lineChart(): string {
  const now = [20, 34, 28, 46, 40, 58, 64];
  const past = [18, 24, 30, 26, 34, 38, 42];
  const pts = (vs: number[]) => vs.map((v, i) => `${i * 40},${108 - v * 1.5}`).join(" ");
  return `<div class="chart" id="dash-visitors"><h4>Visitors by day</h4><svg viewBox="0 0 240 116" role="img" aria-label="Line chart of visitors by day: this week from 20 to 64, last week from 18 to 42"><line class="base" x1="0" y1="110.5" x2="240" y2="110.5"/><polyline class="line past" points="${pts(past)}"/><polyline class="line" points="${pts(now)}"/></svg><p class="legend"><span>This week</span><span class="past">Last week</span></p></div>`;
}

/**
 * A SaaS app: a sidebar and a top bar with search and icon buttons that name
 * themselves in tooltips; four figures with their change; a bar chart and a
 * line chart; recent orders under headers that sort; settings with every kind
 * of control, help, and one field in error; and a toast.
 */
export function dashboardScene(c: SceneContext): string {
  const { s } = c;
  const nav = ([["home", "Overview"], ["orders", "Orders"], ["people", "Customers"], ["invoices", "Invoices"], ["reports", "Reports"], ["settings", "Settings"]] as const)
    .map(([ic, word], i) => `<button type="button" class="nav-item"${i === 0 ? ' aria-current="page"' : ""}>${icon(ic)}<span>${word}</span></button>`)
    .join("");
  const tool = (id: string, label: string, body: string) => `<button type="button" class="icon-btn" aria-label="${label}" aria-describedby="${id}">${body}${tip(id, label)}</button>`;
  const kpi = (label: string, value: string, delta: string, down = false) => `<button type="button" class="kpi"><span class="label">${label}</span><span class="value">${value}</span><span class="delta${down ? " down" : ""}">${delta}</span></button>`;
  const rows = s.items.map((i, n) => `<tr tabindex="0"><th scope="row">${t(i.label)}</th><td>${PEOPLE[n]}</td><td>${DATES[n]}</td><td>${status(n)}</td><td class="num">${t(i.amount)}</td></tr>`).join("");
  const sort = (label: string, cls = "", current = false) => `<th scope="col"${cls ? ` class="${cls}"` : ""}${current ? ' aria-sort="descending"' : ""}><button type="button" class="sort">${label}${icon("sort")}</button></th>`;
  const f = (id: string) => `dash-set-${id}`;
  return [
    head("dashboard", "Dashboard", `${s.business}'s own app, made in ${c.name}: its figures, its orders and its settings. The controls work; nothing is saved.`),
    `<div class="stage"><div class="app frame" id="dash-app">`,
    `<div class="app-side"><p class="app-brand">${paperLogo(s)}<span>${t(s.business)}</span></p><div class="app-nav" role="group" aria-label="Sections">${nav}</div></div>`,
    `<div class="app-main"><div class="app-top"><label class="search">${icon("search")}<span class="sr">Search</span><input type="search" placeholder="Search orders and customers" autocomplete="off"></label><div class="app-tools">`,
    tool("dash-tip-notes", "Notifications", icon("bell")),
    tool("dash-tip-help", "Help", icon("help")),
    tool("dash-tip-account", "Your account", `<span class="me" aria-hidden="true">SR</span>`),
    `</div></div><div class="app-body"><div class="app-head"><h3>Overview</h3><p class="meta">March 1 to 14</p></div>`,
    `<div class="kpis">${kpi(t(s.figureLabel), t(s.figure), "Up 12% on February")}${kpi("Orders", "128", "Up 8% on February")}${kpi("New customers", "23", "3 more than February")}${kpi("Late payments", "2", "1 more since Monday", true)}</div>`,
    `<div class="charts">${barChart()}${lineChart()}</div>`,
    `<div class="app-cols"><div class="panel-card" id="dash-orders-table"><div class="card-head"><h4>Recent orders</h4><div class="filters" role="group" aria-label="Show"><button type="button" class="fchip" aria-pressed="true">All</button><button type="button" class="fchip" aria-pressed="false">Due</button><button type="button" class="fchip" aria-pressed="false">Overdue</button></div></div>`,
    `<div class="wide"><table class="data"><thead><tr>${sort("Item")}${sort("Customer")}${sort("Date", "", true)}<th scope="col">Status</th>${sort("Amount", "num")}</tr></thead><tbody>${rows}</tbody></table></div></div>`,
    `<div class="panel-card settings" id="dash-settings" role="group" aria-labelledby="${f("title")}"><h4 id="${f("title")}">Settings</h4>`,
    `<div class="field"><span class="label-row"><label for="${f("name")}">Business name</label><button type="button" class="help-mark" aria-label="About the business name" aria-describedby="${f("tip")}">?${tip(f("tip"), "Printed on invoices")}</button></span><input id="${f("name")}" type="text" value="${escapeAttr(s.business)}" autocomplete="off"></div>`,
    `<div class="field"><label for="${f("email")}">Email for receipts</label><input id="${f("email")}" type="email" value="accounts@example.com" autocomplete="off" aria-describedby="${f("email-help")}"><p class="field-help" id="${f("email-help")}">A copy of every receipt goes here.</p></div>`,
    `<div class="field"><label for="${f("day")}">Billing day</label><input id="${f("day")}" type="text" inputmode="numeric" value="31" autocomplete="off" aria-invalid="true" aria-describedby="${f("day-error")}"><p class="field-error" id="${f("day-error")}">Choose a day from 1 to 28, so every month has one.</p></div>`,
    `<div class="field"><label for="${f("currency")}">Currency</label><select id="${f("currency")}"><option>US dollar</option><option>Canadian dollar</option><option>Euro</option><option>Pound sterling</option></select></div>`,
    `<p class="check"><input id="${f("summary")}" type="checkbox" checked><label for="${f("summary")}">Email me a summary every Monday</label></p>`,
    `<div class="radios" role="radiogroup" aria-labelledby="${f("numbers")}"><p class="label" id="${f("numbers")}">Number invoices</p><p class="check"><input id="${f("by-year")}" type="radio" name="${f("numbers")}" checked><label for="${f("by-year")}">Again from 1 each year</label></p><p class="check"><input id="${f("in-run")}" type="radio" name="${f("numbers")}"><label for="${f("in-run")}">In one run</label></p></div>`,
    `<p class="switch-row"><label for="${f("remind")}">Remind customers when a payment is late</label><input id="${f("remind")}" type="checkbox" role="switch" checked></p>`,
    `<div class="actions"><button type="button" class="btn solid">Save the settings</button><button type="button" class="btn ghost">Cancel</button></div></div></div>`,
    `<p class="toast"><span>Settings saved</span><button type="button" class="lnk">Undo</button></p>`,
    `</div></div></div></div>`,
  ].join("");
}

/** A phone's tab bar, with the screen it is on marked. */
function phoneTabs(on: number): string {
  return `<div class="ptabs" role="group" aria-label="Screens">${([["home", "Home"], ["orders", "Orders"], ["bag", "Basket"], ["user", "Account"]] as const)
    .map(([ic, word], i) => `<button type="button" class="ptab"${i === on ? ' aria-current="page"' : ""}>${icon(ic)}<span>${word}</span></button>`)
    .join("")}</div>`;
}

/** Three screens of a phone app, side by side: home with a list, one order, and paying for it. */
export function mobileScene(c: SceneContext): string {
  const { s } = c;
  const first = s.items[0];
  const phone = (id: string, caption: string, body: string, on: number) => `<figure class="phone-fig" id="${id}"><div class="phone frame"><div class="screen">${body}</div>${phoneTabs(on)}</div><figcaption>${t(caption)}</figcaption></figure>`;
  return [
    head("mobile", "Mobile app", `Three screens of ${s.business}'s app in ${c.name}, each with its tab bar.`),
    `<div class="stage"><div class="phones">`,
    phone("mobile-home", "Home", `<p class="p-bar">${paperLogo(s)}<span>${t(s.business)}</span></p><p class="p-hello">Good morning, Sam</p><div class="p-due on-band"><span>${t(s.figureLabel)}</span><strong>${t(s.figure)}</strong></div><p class="p-sub">Recent</p><div class="p-list">${s.items.map((i, n) => `<button type="button" class="p-row"><span><span class="p-name">${t(i.label)}</span><span class="p-when">${DATES[n]}</span></span><span class="amt">${t(i.amount)}</span></button>`).join("")}</div>`, 0),
    phone("mobile-order", "One order", `<p class="p-bar"><button type="button" class="lnk">Back</button></p><p class="p-sub">Order 1042 · ${DATES[0]}</p><p class="p-title">${t(first.label)}</p><p class="p-amount">${t(first.amount)}</p>${status(0)}<dl class="p-facts"><div><dt>Customer</dt><dd>${PEOPLE[0]}</dd></div><div><dt>Delivered</dt><dd>${DATES[0]}, 9:40 am</dd></div><div><dt>Reference</dt><dd>00-0001042</dd></div></dl><div class="p-actions"><button type="button" class="btn solid">Send the receipt</button><button type="button" class="btn ghost">Ask a question</button></div>`, 1),
    phone("mobile-pay", "Paying", `<p class="p-bar"><button type="button" class="lnk">Back</button></p><p class="p-title">Your basket</p><ul class="p-lines">${s.items.map((i) => `<li><span>${t(i.label)}</span><span class="amt">${t(i.amount)}</span></li>`).join("")}</ul><p class="p-total"><span>Total</span><strong>${t(s.total)}</strong></p><div class="p-seg" role="group" aria-label="Pay by"><button type="button" class="seg" aria-pressed="true">Card</button><button type="button" class="seg" aria-pressed="false">Bank transfer</button></div><button type="button" class="btn solid p-pay">${t(s.cta)}</button>`, 2),
    `</div></div>`,
  ].join("");
}

/**
 * Posts and ads at the sizes the platforms ask for, each scaled into the panel
 * and labelled with its size. Their type is set in the artboard's own width,
 * so it scales with it, and keeps clear of what a platform crops or covers.
 */
export function socialScene(c: SceneContext): string {
  const { s } = c;
  const art = (id: string, cls: string, caption: string, body: string) => `<figure class="art-fig ${cls}" id="${id}"><div class="art">${body}</div><figcaption>${caption}</figcaption></figure>`;
  return [
    head("social", "Social", `Posts and ads for ${s.business} in ${c.name}, each at a platform's size.`),
    `<div class="stage"><div class="arts">`,
    art("social-post", "a-post", "Post, 4:5 · 1080 × 1350", socialPost(s, c.plainAccent)),
    art("social-story", "a-story", "Story, 9:16 · 1080 × 1920", `<div class="story"><div class="progress"><span></span><span></span><span></span></div><p class="who">${bandLogo(s)}${t(s.business)}</p><p class="big">${t(s.headline)}</p><button type="button" class="pill">${t(s.cta)}</button></div>`),
    art("social-link", "a-link", "Link post, 1.91:1 · 1200 × 628", `<div class="post"><div class="head"><span class="avatar" role="img" aria-label="${logoLabel(s)}"></span><p><strong>${t(s.business)}</strong><span>2 hours ago</span></p></div><p>${t(s.tagline)}</p><div class="link-card"><div class="link-art"><p class="big">${t(s.headline)}</p></div><div class="under"><p class="site">example.com</p><p class="title">${t(s.cta)}</p></div></div><p class="reacts"><button type="button" class="lnk quiet">Like</button><button type="button" class="lnk quiet">Comment</button><button type="button" class="lnk quiet">Share</button></p></div>`),
    art("social-square", "a-square", "Square ad · 1080 × 1080", `<div class="ad ad-square on-band"><p class="ad-who">${bandLogo(s)}<span>${t(s.business)}</span></p><p class="big">${t(s.headline)}</p><button type="button" class="btn solid">${t(s.cta)}</button></div>`),
    art("social-mpu", "a-mpu", "Medium rectangle · 300 × 250", `<div class="ad ad-mpu on-band">${bandLogo(s)}<p class="big">${t(s.headline)}</p><button type="button" class="btn solid">${t(s.cta)}</button></div>`),
    art("social-leader", "a-leader", "Leaderboard · 728 × 90", `<div class="ad ad-leader on-band">${bandLogo(s)}<p class="big">${t(s.headline)}</p><button type="button" class="btn solid">${t(s.cta)}</button></div>`),
    `</div></div>`,
  ].join("");
}

/** A newsletter issue at an email's width: masthead, lead story with its button, sections, and the footer every list owes its readers. */
export function emailScene(c: SceneContext): string {
  const { s } = c;
  return [
    head("email", "Email", `An issue of ${s.business}'s newsletter in ${c.name}, at the 600 pixels most mail apps give an email.`),
    `<div class="stage"><div class="mail-desk"><div class="mail frame" id="email-issue">`,
    `<div class="mail-mast"><p class="site-brand">${paperLogo(s)}<span>${t(s.business)}</span></p><p class="meta">Issue 12 · March 2026</p></div>`,
    `<div class="mail-band on-band"><p class="big">${t(s.headline)}</p></div>`,
    `<div class="mail-lead"><p>${t(s.paragraph)}</p><button type="button" class="btn solid">${t(s.cta)}</button></div>`,
    `<div class="mail-sec"><h3>This month</h3><ul class="price-list">${s.items.map((i) => `<li><span>${t(i.label)}</span><span class="amt">${t(i.amount)}</span></li>`).join("")}</ul></div>`,
    `<div class="mail-sec"><h3>A note from us</h3><blockquote><p>${t(s.quote)}</p></blockquote></div>`,
    `<div class="mail-foot"><p>${t(s.business)} · [Street address]</p><p>You get this because you signed up at example.com.</p><p class="foot-links"><button type="button" class="lnk quiet">Unsubscribe</button><button type="button" class="lnk quiet">See it in your browser</button></p></div>`,
    `</div></div></div>`,
  ].join("");
}

/**
 * Printed work: a letter, its opening sunk in a drop cap where the design sets
 * one, and an invoice, each a Letter sheet; and three 16:9 slides of a deck.
 */
export function documentsScene(c: SceneContext): string {
  const { s } = c;
  const letterhead = `<div class="letterhead">${paperLogo(s)}<span>${t(s.business)}</span><span class="addr">[Street address] · hello@example.com</span></div>`;
  const slide = (cls: string, body: string, caption: string) => `<figure class="slide-fig"><div class="frame"><div class="slide ${cls}">${body}</div></div><figcaption>${caption}</figcaption></figure>`;
  return [
    head("documents", "Documents", `A letter, an invoice and a deck from ${s.business}, in ${c.name}.`),
    `<div class="stage"><div class="sheets">`,
    `<figure class="sheet-fig" id="documents-letter"><div class="sheet letter frame">${letterhead}<p class="date">March 14, 2026</p><p>Dear ${PEOPLE[0]},</p><p class="h">${t(s.headline)}</p><p class="opening">${t(s.paragraph)}</p><blockquote>${t(s.quote)}</blockquote><p>With thanks,</p><p class="sign">[Your name]</p><div class="foot"><span>${t(s.business)}</span><span>1 / 1</span></div></div><figcaption>A letter</figcaption></figure>`,
    `<figure class="sheet-fig" id="documents-invoice"><div class="sheet invoice frame">${letterhead}<p class="h">Invoice 0042</p><div class="bill"><p><span class="k">Billed to</span>${PEOPLE[0]}<br>[Street address]</p><p><span class="k">Issued</span>March 14, 2026<br>${t(s.figureLabel)}</p></div><table><thead><tr><th scope="col">Item</th><th scope="col" class="num">Amount</th></tr></thead><tbody>${s.items.map((i) => `<tr><td>${t(i.label)}</td><td class="num">${t(i.amount)}</td></tr>`).join("")}</tbody><tfoot><tr><th scope="row">Total</th><td class="num">${t(s.total)}</td></tr></tfoot></table><p class="pay">Pay to account 00-0000000, quoting 0042.</p><div class="foot"><span>${t(s.business)}</span><span>1 / 1</span></div></div><figcaption>An invoice</figcaption></figure>`,
    `</div><div class="slides" id="documents-deck">`,
    slide("title on-band", `${bandLogo(s)}<p class="big">${t(s.business)}</p><p>${t(s.tagline)}</p>`, "Slide 1, the title"),
    slide("", `<p class="num">02</p><p class="big">${t(s.headline)}</p><ul>${s.items.slice(0, 3).map((i) => `<li>${t(i.label)}</li>`).join("")}</ul>`, "Slide 2"),
    slide("stat", `<p class="num">03</p><p class="figure">${t(s.figure)}</p><p>${t(s.figureLabel)}</p>`, "Slide 3, a figure"),
    `</div></div>`,
  ].join("");
}

/**
 * The scenes' stylesheet. Read through the vocabulary alone, like the page's;
 * sizes in a scaled artboard are in its own width (`cqw`), so its type keeps
 * its proportion at any size.
 */
export const SCENES_CSS = `
.stage { max-width: 75rem; margin: 0 auto; padding: 0 24px 72px; }
.frame { position: relative; container-type: inline-size; border: 1px solid var(--color-outline); border-radius: var(--radius-md); background-color: var(--color-surface); color: var(--color-on-surface); }
.on-band { color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-brand); background-size: cover; }
/* A small surface on the band is a corner of a cover: what a design draws at a cover's foot (a blot, a ring) stays at the foot of a cover-sized tile, out from under the words (D-51). */
.slide.title, .p-due, .ad, .link-art, .mail-band, .story { background-size: max(100%, 1280px) max(100%, 720px); background-position: left top; }
.logo-chip { width: 28px; height: 28px; flex: none; background: var(--logo-on-primary) center / contain no-repeat; }
.logo-small { width: 24px; height: 24px; flex: none; background: var(--logo) center / contain no-repeat; }
.ic { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.amt, .num, .value, .figure { font-variant-numeric: lining-nums tabular-nums; }
.num { text-align: right; }
.label { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.site { overflow: hidden; }
.site-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 24px; padding: 14px 32px; }
.site-brand { display: flex; align-items: center; gap: 10px; margin: 0; font: var(--type-title-md); }
.site-links { display: flex; flex-wrap: wrap; gap: 4px 8px; margin-left: auto; }
.site-hero { position: relative; isolation: isolate; display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 32px 56px; align-items: center; padding: 72px 56px; }
.site-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); background-position: right top; -webkit-mask-image: linear-gradient(100deg, transparent 0 50%, black 85%); mask-image: linear-gradient(100deg, transparent 0 50%, black 85%); pointer-events: none; }
.site-hero .big { font: var(--type-display-sm); letter-spacing: var(--tracking-display-sm); text-transform: var(--display-case); margin: 0 0 16px; max-width: 16ch; }
.lede { font: var(--type-body-lg); margin: 0 0 28px; max-width: 34em; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.site-card { padding: 24px; border-radius: var(--radius-lg); color: var(--color-on-surface); background-color: var(--color-surface); box-shadow: var(--shadow-3); }
.site-card .figure { font: var(--type-display-sm); color: var(--color-primary); margin: 4px 0 12px; font-variant-numeric: lining-nums proportional-nums; }
.lines, .price-list, .p-lines { list-style: none; margin: 0; padding: 0; }
.lines li, .price-list li, .p-lines li { display: flex; justify-content: space-between; gap: 16px; padding: 8px 0; border-top: 1px solid var(--color-outline); font: var(--type-body-sm); }
.lines .amt, .price-list .amt, .p-lines .amt { flex: none; }
.site-offer { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px 56px; align-items: center; padding: 72px 56px; }
.site-offer h3, .mail-sec h3 { font: var(--type-headline-sm); margin: 0 0 12px; }
.site-offer p { margin: 0 0 20px; max-width: 38em; }
.photo { aspect-ratio: 4 / 3; display: grid; place-items: center; padding: 16px; border-radius: var(--radius-md); background-color: var(--color-surface-variant); background-image: var(--gradient-surface); text-align: center; }
/* The placeholder's words on a plate of their own, since the desk under it may carry a design's marks. */
.photo span { padding: 6px 12px; border-radius: var(--radius-sm); background-color: var(--color-surface); color: var(--color-on-surface-variant); font: var(--type-label-lg); }
.site-quote { margin: 0; padding: 56px max(56px, 12%); border-top: var(--rule-weight) var(--rule-style) var(--color-outline); }
.site-quote p { font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); margin: 0 0 16px; max-width: 30ch; }
.site-quote p::before { content: "\\201C"; color: var(--color-primary); }
.site-quote p::after { content: "\\201D"; color: var(--color-primary); }
.site-quote footer { font: var(--type-label-lg); color: var(--color-on-surface-variant); }
.site-cta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px 32px; padding: 48px 56px; }
.site-cta .big { font: var(--type-headline-sm); margin: 0; max-width: 28ch; }
.site-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 32px; padding: 24px 32px; font: var(--type-body-sm); color: var(--color-on-surface-variant); }
.site-foot p { margin: 0; }
.site-foot .site-brand { color: var(--color-on-surface); font: var(--type-label-lg); }
.foot-links { display: flex; gap: 8px; margin-left: auto; }
.app { display: grid; grid-template-columns: 220px minmax(0, 1fr); font: var(--type-body-sm); }
.app p { margin: 0; }
.app-side { padding: 20px 12px; border-right: 1px solid var(--color-outline); }
.app-brand { display: flex; align-items: center; gap: 10px; padding: 0 8px 20px; font: var(--type-title-md); }
.app-nav { display: flex; flex-direction: column; gap: 2px; }
.nav-item { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 8px 12px; border-radius: var(--radius-md); font: var(--type-label-lg); color: var(--color-on-surface-variant); text-align: left; }
.nav-item[aria-current] { color: var(--color-primary); box-shadow: inset 3px 0 0 currentColor; }
.app-main { min-width: 0; }
.app-top { display: flex; align-items: center; gap: 16px; padding: 8px 20px; border-bottom: 1px solid var(--color-outline); }
.search { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; max-width: 22rem; min-height: 44px; padding: 0 12px; border: 1px solid var(--color-on-surface-variant); border-radius: var(--radius-full); color: var(--color-on-surface-variant); }
.search input { flex: 1; width: 100%; min-width: 0; min-height: 40px; border: 0; padding: 0; background: none; color: var(--color-on-surface); font: var(--type-body-sm); outline: none; }
.search input::placeholder { color: var(--color-on-surface-variant); opacity: 1; }
.app-tools { display: flex; flex: none; align-items: center; gap: 4px; margin-left: auto; }
.icon-btn { position: relative; display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--radius-full); color: var(--color-on-surface-variant); }
.me { display: grid; place-items: center; width: 32px; height: 32px; border-radius: var(--radius-full); background-color: var(--color-band); color: var(--color-on-band); font: var(--type-label-sm); }
/* Room under the top bar for a tool's tooltip: it drops into this gap, which nothing else uses. */
.app-body { display: flex; flex-direction: column; gap: 20px; padding: 40px 20px 24px; }
.app-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; }
.app-head h3 { font: var(--type-headline-sm); margin: 0; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
.kpi { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 14px 16px; border: 1px solid var(--color-outline); border-radius: var(--radius-md); text-align: left; }
.kpi .value { font: var(--type-headline-sm); font-variant-numeric: lining-nums tabular-nums; color: var(--color-on-surface); }
.kpi .delta { font: var(--type-label-md); color: var(--color-primary); }
.kpi .delta.down { color: var(--color-error); }
.charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
.chart, .panel-card { padding: 16px; border: 1px solid var(--color-outline); border-radius: var(--radius-md); }
.chart h4, .panel-card h4 { font: var(--type-title-md); margin: 0 0 12px; }
.plot { display: flex; align-items: stretch; gap: 6%; height: 168px; padding: 0 2%; border-bottom: 1px solid var(--color-outline); }
.plot .col { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; }
.plot .bar { display: block; width: 100%; border-radius: var(--radius-sm) var(--radius-sm) 0 0; background-color: var(--color-primary); }
.plot .bar.now { background-color: var(--color-secondary); }
.plot .x { position: absolute; top: 100%; padding-top: 6px; font: var(--type-label-sm); color: var(--color-on-surface-variant); white-space: nowrap; }
.chart:has(.plot) { padding-bottom: 36px; }
.chart svg { display: block; width: 100%; height: auto; overflow: visible; }
.chart .base { stroke: var(--color-outline); stroke-width: 1; }
.chart .line { fill: none; stroke: var(--color-primary); stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; }
.chart .line.past { stroke: var(--color-tertiary); stroke-dasharray: 6 5; }
.legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 8px 0 0; font: var(--type-label-md); color: var(--color-on-surface-variant); }
.legend span::before { content: ""; display: inline-block; width: 14px; height: 3px; margin-right: 6px; vertical-align: middle; background: var(--color-primary); }
.legend span.past::before { background: var(--color-tertiary); }
.app-cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.card-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 0 0 8px; }
.card-head h4 { margin: 0; }
.filters { display: flex; gap: 6px; }
.fchip { display: inline-flex; align-items: center; min-height: 32px; padding: 4px 14px; border-radius: var(--radius-full); font: var(--type-label-md); color: var(--color-on-surface-variant); box-shadow: inset 0 0 0 1px var(--color-on-surface-variant); }
.fchip[aria-pressed="true"] { color: var(--color-on-secondary); background-color: var(--color-secondary); box-shadow: none; }
.data { width: 100%; border-collapse: collapse; font: var(--type-body-sm); font-variant-numeric: lining-nums tabular-nums; }
.data th, .data td { padding: 10px 8px; text-align: left; border-bottom: 1px solid var(--color-outline); vertical-align: middle; }
.data thead th { padding: 0 2px; border-bottom: var(--rule-weight) var(--rule-style) var(--color-on-surface); font: var(--type-label-md); color: var(--color-on-surface-variant); white-space: nowrap; }
.data tbody th { font: var(--type-body-sm); }
.data .num { text-align: right; }
.sort { display: inline-flex; align-items: center; gap: 2px; min-height: 36px; padding: 0 6px; border-radius: var(--radius-sm); font: inherit; color: inherit; }
.sort .ic { width: 16px; height: 16px; opacity: 0.55; }
th[aria-sort] .sort { color: var(--color-on-surface); }
th[aria-sort] .sort .ic { opacity: 1; }
.data .num .sort { flex-direction: row-reverse; }
.status { display: inline-block; align-self: flex-start; padding: 2px 10px; border-radius: var(--radius-full); font: var(--type-label-sm); white-space: nowrap; }
.status.paid { background-color: var(--color-primary); color: var(--color-on-primary); }
.status.due { background-color: var(--color-secondary); color: var(--color-on-secondary); }
.status.late { color: var(--color-error); box-shadow: inset 0 0 0 1px currentColor; }
.settings { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 16px 40px; }
.settings h4, .settings .actions { grid-column: 1 / -1; margin: 0; }
.field { display: flex; flex-direction: column; gap: 4px; }
.field label, .radios .label { font: var(--type-label-lg); color: var(--color-on-surface); }
.label-row { display: flex; align-items: center; gap: 4px; min-height: 24px; }
.field input, .field select { width: 100%; min-height: 44px; padding: 8px 12px; font: var(--type-body-md); color: var(--color-on-surface); background-color: var(--color-surface); border: 1px solid var(--color-on-surface-variant); border-radius: var(--radius-sm); }
.field [aria-invalid="true"] { border-color: var(--color-error); box-shadow: inset 0 0 0 1px var(--color-error); }
.field-help { margin: 0; font: var(--type-label-md); color: var(--color-on-surface-variant); }
.field-error { margin: 0; font: var(--type-label-md); color: var(--color-error); }
.help-mark { position: relative; display: grid; place-items: center; width: 44px; height: 44px; margin: -10px 0; color: var(--color-on-surface-variant); font: var(--type-label-md); font-weight: 700; border-radius: var(--radius-full); }
.help-mark::after { content: ""; position: absolute; inset: 11px; border-radius: var(--radius-full); box-shadow: inset 0 0 0 1.5px currentColor; pointer-events: none; }
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; margin: 0; }
.check label { font: var(--type-body-md); cursor: pointer; flex: 1; padding: 10px 0; }
.check input { width: 20px; height: 20px; margin: 0; flex: none; accent-color: var(--color-primary); cursor: pointer; }
.radios { display: flex; flex-direction: column; }
.radios .label { margin: 0 0 2px; }
.switch-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; margin: 0; }
.switch-row label { font: var(--type-body-md); cursor: pointer; padding: 10px 0; }
[role="switch"] { -webkit-appearance: none; appearance: none; flex: none; width: 48px; height: 28px; margin: 0; border-radius: var(--radius-full); cursor: pointer; border: 2px solid var(--color-on-surface-variant); background: radial-gradient(circle at 12px 50%, var(--color-on-surface-variant) 7px, transparent 8px) no-repeat, var(--color-surface); }
[role="switch"]:checked { border-color: var(--color-primary); background: radial-gradient(circle at 32px 50%, var(--color-on-primary) 7px, transparent 8px) no-repeat, var(--color-primary); }
.settings .actions { margin-top: 4px; }
.toast { align-self: flex-end; display: flex; align-items: center; gap: 16px; margin: 0; padding: 6px 8px 6px 16px; border-radius: var(--radius-md); background-color: var(--color-on-surface); color: var(--color-surface); box-shadow: var(--shadow-3); font: var(--type-label-lg); }
.toast .lnk { color: inherit; }
.phones { display: grid; grid-template-columns: repeat(3, minmax(0, 300px)); justify-content: center; gap: 40px; }
.phone-fig { margin: 0; display: flex; flex-direction: column; gap: 10px; }
.phone-fig figcaption, .art-fig figcaption, .sheet-fig figcaption, .slide-fig figcaption { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.phone { aspect-ratio: 9 / 19.5; display: flex; flex-direction: column; overflow: hidden; border-radius: 28px; box-shadow: var(--shadow-2); font: var(--type-body-sm); }
.screen { flex: 1; display: flex; flex-direction: column; gap: 10px; padding: 18px 16px 12px; min-height: 0; }
.screen p { margin: 0; }
.p-bar { display: flex; align-items: center; gap: 8px; min-height: 32px; font: var(--type-title-sm); }
.p-hello { font: var(--type-headline-sm); }
.p-due { display: flex; flex-direction: column; gap: 2px; padding: 14px 16px; border-radius: var(--radius-lg); }
.p-due span { font: var(--type-label-md); }
.p-due strong { font: var(--type-headline-sm); font-variant-numeric: lining-nums proportional-nums; }
.p-sub { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.p-list { display: flex; flex-direction: column; gap: 6px; }
.p-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 52px; padding: 8px 12px; border: 1px solid var(--color-outline); border-radius: var(--radius-md); text-align: left; }
.p-row > span:first-child { display: flex; flex-direction: column; min-width: 0; }
.p-name { font: var(--type-label-lg); color: var(--color-on-surface); }
.p-when { font: var(--type-label-sm); color: var(--color-on-surface-variant); }
.p-title { font: var(--type-title-lg); }
.p-amount { font: var(--type-display-sm); font-variant-numeric: lining-nums proportional-nums; color: var(--color-primary); }
.p-facts { margin: 4px 0 0; }
.p-facts div { display: flex; justify-content: space-between; gap: 8px; padding: 8px 0; border-top: 1px solid var(--color-outline); }
.p-facts dt { color: var(--color-on-surface-variant); }
.p-facts dd { margin: 0; text-align: right; }
.p-actions { display: flex; flex-direction: column; gap: 8px; margin-top: auto; }
.p-total { display: flex; justify-content: space-between; padding: 10px 0 0; border-top: var(--rule-weight) var(--rule-style) var(--color-on-surface); font: var(--type-title-md); }
.p-seg { display: flex; padding: 3px; gap: 3px; border-radius: var(--radius-md); box-shadow: inset 0 0 0 1px var(--color-on-surface-variant); }
.seg { flex: 1; min-height: 36px; padding: 0 8px; border-radius: var(--radius-sm); font: var(--type-label-md); text-align: center; color: var(--color-on-surface-variant); }
.seg[aria-pressed="true"] { background-color: var(--color-on-surface); color: var(--color-surface); }
.p-pay { margin-top: auto; width: 100%; }
.ptabs { display: flex; border-top: 1px solid var(--color-outline); padding: 4px 6px 10px; }
.ptab { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 0; border-radius: var(--radius-md); font: var(--type-label-sm); color: var(--color-on-surface-variant); }
.ptab[aria-current] { color: var(--color-primary); }
.arts { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 40px 32px; }
.art-fig { margin: 0; display: flex; flex-direction: column; gap: 10px; width: 100%; }
.art { position: relative; container-type: inline-size; overflow: hidden; box-shadow: 0 0 0 1px var(--color-outline); }
.a-post { max-width: 360px; }
.a-story { max-width: 260px; }
.a-link { max-width: 440px; }
.a-square { max-width: 320px; }
.a-mpu { max-width: 300px; }
.a-leader { max-width: 728px; }
.social { aspect-ratio: 4 / 5; position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; padding: 10%; color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-accent); }
/* With no accent gradient of its own, a post is the second colour, so its words are the ink checked against that. */
.social.plain { color: var(--color-on-secondary); }
.social::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); background-position: right top; -webkit-mask-image: linear-gradient(90deg, transparent 0 25%, black 55%), linear-gradient(180deg, black 0 16%, transparent 34%); mask-image: linear-gradient(90deg, transparent 0 25%, black 55%), linear-gradient(180deg, black 0 16%, transparent 34%); -webkit-mask-composite: source-in; mask-composite: intersect; }
.social .big { font: var(--type-headline-md); font-size: 9.5cqw; line-height: 1.05; letter-spacing: var(--tracking-headline-md); text-transform: var(--display-case); margin: 0; }
.social .small { font: var(--type-label-md); font-size: 4cqw; margin: 0; }
.social .logo-chip { width: 9cqw; height: 9cqw; }
/* A story's own words keep out of the top 14% and the bottom 20%, which the platform covers (D-62). */
.story { aspect-ratio: 9 / 16; display: flex; flex-direction: column; gap: 5cqw; padding: 6cqw 8cqw 36cqw; color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-brand); }
.story .progress { display: flex; gap: 2cqw; }
.story .progress span { flex: 1; height: 1.2cqw; border-radius: var(--radius-full); background: currentColor; opacity: 0.4; }
.story .progress span:first-child { opacity: 1; }
.story .who { display: flex; align-items: center; gap: 3cqw; margin: 0; font: var(--type-label-lg); font-size: 5.2cqw; }
.story .who .logo-chip { width: 9cqw; height: 9cqw; }
.story .big { margin: auto 0 0; font: var(--type-headline-md); font-size: 11cqw; line-height: 1.05; letter-spacing: var(--tracking-headline-md); text-transform: var(--display-case); }
.pill { align-self: flex-start; padding: 3.5cqw 6cqw; border-radius: var(--radius-full); background-color: var(--color-on-band); color: var(--color-band); font: var(--type-label-lg); font-size: 5cqw; }
.post { padding: 16px; display: flex; flex-direction: column; gap: 10px; font: var(--type-body-sm); }
.post p { margin: 0; }
.post .head { display: flex; align-items: center; gap: 10px; }
.post .head p { display: flex; flex-direction: column; }
.post .head strong { font: var(--type-label-lg); }
.post .head span, .post .site { font: var(--type-label-sm); color: var(--color-on-surface-variant); }
.avatar { width: 40px; height: 40px; flex: none; border-radius: var(--radius-full); background: var(--logo-on-primary) center / 62% no-repeat var(--color-band); }
.link-card { border: 1px solid var(--color-outline); border-radius: var(--radius-md); overflow: hidden; }
.link-art { position: relative; aspect-ratio: 1.91 / 1; display: flex; align-items: flex-end; padding: 0 5% 5%; color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-brand); }
.link-art .big { font: var(--type-headline-sm); font-size: 6.4cqw; line-height: 1.1; text-transform: var(--display-case); max-width: 80%; }
.under { padding: 10px 12px; }
.post .site { text-transform: uppercase; letter-spacing: 0.06em; }
.post .title { font: var(--type-title-sm); margin-top: 2px; }
.reacts { display: flex; gap: 4px; margin: 0 -6px; }
.ad { position: relative; isolation: isolate; display: flex; }
/* The room at its foot is for the tails of the last line: the ads clamp a title to whole lines, set tight */
.ad .big { margin: 0; padding-bottom: 0.12em; font: var(--type-headline-md); line-height: 1.05; letter-spacing: var(--tracking-headline-md); text-transform: var(--display-case); }
.ad .btn { min-height: 0; }
.ad .btn.solid, .pill { white-space: nowrap; }
.ad-square { aspect-ratio: 1; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 4cqw; padding: 8cqw; }
.ad-square .logo-chip { width: 10cqw; height: 10cqw; }
.ad-square .big { font-size: 9cqw; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; line-clamp: 4; overflow: hidden; }
.ad-who { display: flex; align-items: center; gap: 3cqw; margin: 0; font: var(--type-label-lg); font-size: 4.4cqw; }
.ad-square .btn { font-size: 4.4cqw; padding: 2.8cqw 5cqw; }
.ad-mpu { aspect-ratio: 300 / 250; flex-direction: column; align-items: flex-start; justify-content: space-between; padding: 7cqw; }
.ad-mpu .logo-chip { width: 11cqw; height: 11cqw; }
.ad-mpu .big { font-size: 8cqw; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
.ad-mpu .btn { font-size: 5cqw; padding: 2.8cqw 5cqw; }
.ad-leader { aspect-ratio: 728 / 90; align-items: center; gap: 3cqw; padding: 0 3cqw; }
.ad-leader .logo-chip { width: 5.5cqw; height: 5.5cqw; }
.ad-leader .big { flex: 1; min-width: 0; font-size: 3cqw; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.ad-leader .btn { font-size: 3cqw; padding: 1.4cqw 2.4cqw; }
.mail-desk { padding: 32px 16px; border-radius: var(--radius-lg); background-color: var(--color-surface-variant); }
.mail { max-width: 600px; margin: 0 auto; overflow: hidden; }
.mail-mast { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 20px 32px; border-bottom: var(--rule-weight) var(--rule-style) var(--color-on-surface); }
.mail-mast p { margin: 0; }
.mail-band { padding: 40px 32px; }
.mail-band .big { margin: 0; font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); text-transform: var(--display-case); }
.mail-lead, .mail-sec { padding: 28px 32px 8px; }
.mail-lead p { margin: 0 0 20px; }
.mail-sec blockquote { margin: 0; padding: 0 0 0 16px; border-left: 3px solid var(--color-primary); font: var(--type-title-md); font-style: italic; }
.mail-sec blockquote p { margin: 0; }
.mail-foot { margin-top: 28px; padding: 20px 32px 24px; border-top: 1px solid var(--color-outline); font: var(--type-label-md); color: var(--color-on-surface-variant); }
.mail-foot p { margin: 0 0 6px; }
.mail-foot .foot-links { margin: 8px -6px 0; }
.sheets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px; }
.sheet-fig, .slide-fig { margin: 0; display: flex; flex-direction: column; gap: 10px; }
/* A sheet is set in its own width, which only its figure can give it: an element cannot measure itself. */
.sheet-fig { container-type: inline-size; }
.sheet { container-type: normal; aspect-ratio: 8.5 / 11; display: flex; flex-direction: column; gap: 1.6cqw; padding: 9cqw 10cqw 6cqw; font-size: 2.2cqw; line-height: 1.5; border-radius: 0; box-shadow: var(--shadow-2); }
.sheet p { margin: 0; }
.letterhead { display: flex; flex-wrap: wrap; align-items: center; gap: 1cqw 2cqw; padding-bottom: 2cqw; margin-bottom: 2cqw; border-bottom: var(--rule-weight) var(--rule-style) var(--color-primary); font: var(--type-label-lg); font-size: 2.6cqw; }
.letterhead .logo-small { width: 5cqw; height: 5cqw; }
.letterhead .addr { margin-left: auto; font: var(--type-label-md); font-size: 1.9cqw; color: var(--color-on-surface-variant); }
.sheet .date { color: var(--color-on-surface-variant); }
.sheet .h { font: var(--type-headline-sm); font-size: 4.2cqw; line-height: 1.2; margin: 1cqw 0; color: var(--color-primary); }
.sheet blockquote { margin: 1cqw 0; padding: 0 0 0 2.4cqw; border-left: 0.6cqw solid var(--color-primary); font-style: italic; }
.sheet .sign { font-weight: 700; }
.sheet .foot { margin-top: auto; display: flex; justify-content: space-between; padding-top: 2cqw; border-top: 1px solid var(--color-outline); font-size: 1.7cqw; color: var(--color-on-surface-variant); }
.bill { display: grid; grid-template-columns: 1fr 1fr; gap: 3cqw; }
.bill .k { display: block; font: var(--type-label-md); font-size: 1.8cqw; color: var(--color-on-surface-variant); text-transform: uppercase; letter-spacing: 0.06em; }
.sheet table { width: 100%; margin: 2cqw 0 0; border-collapse: collapse; font-variant-numeric: lining-nums tabular-nums; }
.sheet th, .sheet td { padding: 1.2cqw 0; text-align: left; border-bottom: 1px solid var(--color-outline); }
.sheet thead th { font: var(--type-label-md); font-size: 1.8cqw; color: var(--color-on-surface-variant); text-transform: uppercase; letter-spacing: 0.06em; border-bottom-color: var(--color-on-surface); }
.sheet tfoot th, .sheet tfoot td { font-weight: 700; border-bottom: 0; border-top: var(--rule-weight) var(--rule-style) var(--color-on-surface); }
.sheet .num { text-align: right; }
.pay { margin-top: 2cqw !important; color: var(--color-on-surface-variant); }
.slides { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin-top: 40px; }
.slide { aspect-ratio: 16 / 9; min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: center; gap: 2cqw; padding: 6cqw 7cqw; background-color: var(--color-surface); }
.slide p { margin: 0; }
.slide .num { text-align: left; font: var(--type-label-lg); font-size: 3.4cqw; color: var(--color-primary); }
.slide .big { font: var(--type-headline-lg); font-size: 6cqw; line-height: 1.08; letter-spacing: var(--tracking-headline-lg); text-transform: var(--display-case); }
.slide ul { margin: 0; padding-left: 1.2em; font-size: 3.4cqw; line-height: 1.35; }
.slide.title { position: relative; isolation: isolate; }
.slide.title .logo-chip { width: 8cqw; height: 8cqw; }
.slide.title p:last-child { font-size: 4cqw; line-height: 1.35; }
.slide.stat .figure { font: var(--type-display-lg); font-size: 15cqw; line-height: 1; color: var(--color-primary); font-variant-numeric: lining-nums proportional-nums; }
.slide.stat p:last-child { font-size: 4.4cqw; color: var(--color-on-surface-variant); }
.slide-fig .frame { overflow: hidden; }
.letter .opening::first-letter { -webkit-initial-letter: var(--initial-letter); initial-letter: var(--initial-letter); }
@container not style(--initial-letter: normal) { .letter .opening::first-letter { margin-inline-end: 0.08em; font-family: var(--font-display-lg); color: var(--color-primary); } }
`.trim();

/** The scenes' layout on a tablet and a phone: two columns become one, the sidebar folds into a row, phones and sheets stack. */
export const SCENES_NARROW_CSS = `
@media (max-width: 900px) {
  .site-hero, .site-offer { grid-template-columns: minmax(0, 1fr); padding: 48px 28px; }
  .site-quote { padding: 40px 28px; }
  .site-cta { padding: 36px 28px; }
  .app { grid-template-columns: minmax(0, 1fr); }
  .app-side { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-right: 0; border-bottom: 1px solid var(--color-outline); overflow-x: auto; }
  .app-brand { padding: 0 8px 0 0; }
  .app-nav { flex-direction: row; }
  .nav-item { white-space: nowrap; }
  .nav-item[aria-current] { box-shadow: inset 0 -3px 0 currentColor; }
  .phones { grid-template-columns: minmax(0, 300px); }
  .sheets, .slides { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .stage { padding: 0 16px 56px; }
  .site-nav { padding: 12px 16px; }
  .site-links { margin-left: 0; order: 3; width: 100%; }
  .site-hero, .site-offer { padding: 36px 20px; }
  .site-hero::before { display: none; }
  .site-quote, .site-cta { padding: 32px 20px; }
  .site-foot { padding: 20px 16px; }
  .app-brand span { display: none; }
  .app-top { padding: 8px 12px; gap: 4px; }
  .app-body { padding: 40px 12px 20px; }
  .settings { grid-template-columns: minmax(0, 1fr); }
  .mail-desk { padding: 0; background: none; }
  .mail-mast, .mail-band, .mail-lead, .mail-sec, .mail-foot { padding-left: 20px; padding-right: 20px; }
}
`.trim();
