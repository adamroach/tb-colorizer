/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

// One row per account: its name in its color, and a radio button for each color and for none. A choice is saved at
// once; the background applies it.

import { PALETTE } from "../../shared/palette.js";
import { getColors, setColor } from "../../shared/settings.js";

const translate = browser.i18n.getMessage;
const darkMode = matchMedia("(prefers-color-scheme: dark)");

function createElement(name, properties = {}, ...children) {
  const element = Object.assign(document.createElement(name), properties);
  element.append(...children);
  return element;
}

function showColor(element, name) {
  const { bg = "", fg = "" } = PALETTE[name]?.[darkMode.matches ? "dark" : "light"] ?? {};
  element.style.backgroundColor = bg;
  element.style.color = fg;
}

function createChoice(account, name, checked) {
  const label = translate(name ? `color_${name}` : "colorNone");
  const input = createElement("input", { type: "radio", name: account.id, value: name, checked });
  input.setAttribute("aria-label", label);
  input.addEventListener("change", () => setColor(account.id, name || null).catch(console.error));
  const swatch = createElement("label", { title: label, className: name ? "" : "none" }, input, name ? "A" : label);
  if (name) {
    swatch.dataset.color = name;
  }
  return swatch;
}

function createAccountRow(account, current) {
  const preview = createElement("span", { className: "account" }, account.name);
  preview.dataset.color = current ?? "";
  const choices = createElement(
    "fieldset",
    {},
    createElement("legend", {}, translate("colorChoices", account.name)),
    createChoice(account, "", !current),
    ...Object.keys(PALETTE).map(name => createChoice(account, name, name == current))
  );
  choices.addEventListener("change", ({ target }) => {
    preview.dataset.color = target.value;
    paint();
  });
  return createElement("li", {}, preview, choices);
}

/** Colors swatches and previews for light or dark mode, whichever the page shows. */
function paint() {
  for (const element of document.querySelectorAll("[data-color]")) {
    showColor(element, element.dataset.color);
  }
}

async function init() {
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = translate(element.dataset.i18n);
  }
  document.documentElement.lang = browser.i18n.getUILanguage();
  const [accounts, colors] = await Promise.all([browser.accounts.list(false), getColors()]);
  document.getElementById("accounts").append(...accounts.map(account => createAccountRow(account, colors[account.id])));
  document.getElementById("no-accounts").hidden = accounts.length > 0;
  paint();
  darkMode.addEventListener("change", paint);
}

init().catch(console.error);
