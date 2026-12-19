"use strict";

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const rate = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4
});

const formatters = {
  number: value => number.format(value),
  money: value => money.format(value),
  rate: value => rate.format(value) + "/mi",
  perMile: value => money.format(value) + "/mi",
  percent: value => number.format(value) + "%",
  pounds: value => number.format(value) + " lb",
  area: value => number.format(value) + " sq ft",
  hours: value => number.format(value) + " hr",
  ounces: value => number.format(value) + " fl oz",
  miles: value => number.format(value) + " mi",
  date: value => new Date(value).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }),
  weeks: value => number.format(value) + " wk"
};

const forms = [...document.querySelectorAll("form[data-calc]")];

function configureFields(form) {
  for (const group of form.querySelectorAll("[data-mode]")) {
    const active = group.dataset.mode === form.elements.mode.value;
    group.hidden = !active;
    group.disabled = !active;
  }
  if (form.dataset.calc === "convertPricingRate") {
    const markupInput = form.elements.direction.value === "markup";
    const label = markupInput ? "Markup (%)" : "Margin (%)";
    form.querySelector("[data-conversion-input]").textContent = label;
    form.querySelector("[data-conversion-result]").textContent = markupInput ? "Equivalent margin" : "Equivalent markup";
  }
}

function valuesFrom(form, excludedField) {
  const values = {};
  for (const field of form.querySelectorAll("input[name], select[name]")) {
    if (field.name === excludedField || field.matches(":disabled")) continue;
    if (!field.validity.valid) {
      const label = field.labels[0].textContent.trim();
      const message = field.validity.valueMissing ? "Enter a value." : field.validationMessage;
      throw new RangeError(label + " — " + message);
    }
    values[field.name] = field.type === "number"
      ? (field.value === "" ? null : field.valueAsNumber)
      : field.value;
  }
  return values;
}

function refresh(form) {
  configureFields(form);
  const calculator = form.dataset.calc;
  const message = form.querySelector("[data-message]");
  let results = {};
  message.textContent = "";
  try {
    const values = valuesFrom(form);
    if (calculator === "evaluateLoad") {
      try {
        const costs = document.querySelector('[data-calc="trucking"]');
        values.costPerMile = TradesheetCalc.trucking({ ...valuesFrom(costs, "target"), target: 0 }).costPerMile;
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        throw new RangeError("Enter valid monthly costs and miles above.");
      }
    }
    results = TradesheetCalc[calculator](values);
    if (calculator === "seller" && results.targetPrice === null) {
      message.textContent = "The percentage fee and target margin must add up to less than 100%.";
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    message.textContent = error.message;
  }
  for (const output of form.querySelectorAll("[data-result]")) {
    const value = results[output.dataset.result];
    const display = Number.isFinite(value) ? formatters[output.dataset.format](value) : "—";
    if (output.textContent !== display) output.textContent = display;
  }
}

for (const form of forms) {
  const update = event => {
    if (event.target.name === "service") {
      form.elements.multiplier.value = event.target.value;
    }
    refresh(form);
    if (form.dataset.calc === "trucking") {
      refresh(document.querySelector('[data-calc="evaluateLoad"]'));
    }
  };
  form.addEventListener("input", update);
  form.addEventListener("submit", event => {
    event.preventDefault();
    update(event);
  });
  refresh(form);
}
