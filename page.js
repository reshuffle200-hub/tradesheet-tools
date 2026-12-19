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
  date: value => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
  },
  weeks: value => number.format(value) + " wk"
};

const forms = [...document.querySelectorAll("form[data-calc]")];

function ensureErrorElement(field) {
  const container = field.closest(".field") || field.parentElement;
  const errorId = (field.id || field.name) + "-error";
  let errorEl = container.querySelector("#" + CSS.escape(errorId));
  if (!errorEl) {
    errorEl = document.createElement("p");
    errorEl.className = "field-error";
    errorEl.id = errorId;
    container.appendChild(errorEl);
  }
  return errorEl;
}

function setFieldError(field, errorText) {
  if (!field) return;
  const errorEl = ensureErrorElement(field);
  if (errorText) {
    field.setAttribute("aria-invalid", "true");
    const describedBy = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter(Boolean);
    if (!describedBy.includes(errorEl.id)) {
      describedBy.push(errorEl.id);
      field.setAttribute("aria-describedby", describedBy.join(" "));
    }
    if (errorEl.textContent !== errorText) errorEl.textContent = errorText;
  } else {
    field.removeAttribute("aria-invalid");
    const describedBy = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter(id => id && id !== errorEl.id);
    if (describedBy.length) {
      field.setAttribute("aria-describedby", describedBy.join(" "));
    } else {
      field.removeAttribute("aria-describedby");
    }
    if (errorEl.textContent !== "") errorEl.textContent = "";
  }
}

function clearFieldErrors(form) {
  for (const field of form.querySelectorAll("input[name], select[name]")) {
    setFieldError(field, "");
  }
}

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

function valuesFrom(form, excludedField, reportErrors = true) {
  const values = {};
  const errors = [];
  for (const field of form.querySelectorAll("input[name], select[name]")) {
    if (field.name === excludedField || field.matches(":disabled")) continue;
    if (!field.validity.valid) {
      const label = field.labels[0] ? field.labels[0].textContent.trim() : field.name;
      const msg = field.validity.valueMissing ? "Enter a value." : field.validationMessage;
      if (reportErrors) setFieldError(field, msg);
      errors.push(label + " — " + msg);
      continue;
    }
    values[field.name] = field.type === "number"
      ? (field.value === "" ? null : field.valueAsNumber)
      : field.value;
  }
  if (errors.length) {
    throw new RangeError(errors.length === 1 ? errors[0] : "Check the highlighted fields.");
  }
  return values;
}

function applyCrossFieldError(form, calculator, error) {
  const msg = error.message;
  if (calculator === "cohost" && msg.includes("cleaning fee")) {
    setFieldError(form.elements.cleaningFee, msg);
    return;
  }
  if (calculator === "seedStart") {
    if (msg.includes("Transplant date is before")) {
      setFieldError(form.elements.transplantWeeks, msg);
      form.elements.weeksBefore.setAttribute("aria-invalid", "true");
    } else if (msg.includes("frost")) {
      setFieldError(form.elements.frost, msg);
    } else if (msg.includes("Weeks before")) {
      setFieldError(form.elements.weeksBefore, msg);
    } else if (msg.includes("Transplant weeks")) {
      setFieldError(form.elements.transplantWeeks, msg);
    } else if (msg.includes("maturity")) {
      setFieldError(form.elements.maturity, msg);
    }
  }
}

function refresh(form) {
  configureFields(form);
  clearFieldErrors(form);
  const calculator = form.dataset.calc;
  const message = form.querySelector("[data-message]");
  if (message && !message.hasAttribute("role")) {
    message.setAttribute("role", "status");
  }
  let results = {};
  let nextMessage = "";
  try {
    const values = valuesFrom(form);
    if (calculator === "evaluateLoad") {
      try {
        const costs = document.querySelector('[data-calc="trucking"]');
        values.costPerMile = TradesheetCalc.trucking({ ...valuesFrom(costs, "target", false), target: 0 }).costPerMile;
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        throw new RangeError("Enter valid monthly costs and miles above.");
      }
    }
    results = TradesheetCalc[calculator](values);
    if (calculator === "seller" && results.targetPrice === null) {
      const expenses = values.item + values.shipping + values.fixedFee;
      nextMessage = expenses === 0
        ? "With zero costs, target margin cannot exceed 100% minus the percentage fee."
        : "With positive costs, the percentage fee and target margin must add up to less than 100%.";
      setFieldError(form.elements.target, nextMessage);
      form.elements.feeRate.setAttribute("aria-invalid", "true");
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    applyCrossFieldError(form, calculator, error);
    nextMessage = error.message;
  }
  if (message && message.textContent !== nextMessage) {
    message.textContent = nextMessage;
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
