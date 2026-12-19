// A classic script works on file:// as well as GitHub Pages.
(function () {
  "use strict";

  function nonnegative(value, label) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(label + " must be zero or greater.");
    }
    return value;
  }

  function positive(value, label) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(label + " must be greater than zero.");
    }
    return value;
  }

  function percent(value, label) {
    nonnegative(value, label);
    if (value >= 100) throw new RangeError(label + " must be below 100%.");
    return value / 100;
  }

  function finiteResults(results) {
    if (Object.values(results).some(value => value !== null && !Number.isFinite(value))) {
      throw new RangeError("These inputs produce a result outside the calculator’s range.");
    }
    return results;
  }

  function ceilQuantity(value) {
    // Treat floating-point noise around exact positive integers as the integer.
    const nearest = Math.round(value);
    const tolerance = 4 * Number.EPSILON * Math.abs(value);
    return nearest > 0 && Math.abs(value - nearest) <= tolerance ? nearest : Math.ceil(value);
  }

  function ceilCent(value) {
    return ceilQuantity(value * 100) / 100;
  }

  function markupComparison({ cost, rate }) {
    nonnegative(cost, "Job cost");
    const fraction = percent(rate, "Comparison percentage");
    const markupPrice = cost * (1 + fraction);
    const marginPrice = cost / (1 - fraction);
    const difference = (cost * fraction * fraction) / (1 - fraction);
    return finiteResults({ markupPrice, marginPrice, difference });
  }

  function convertPricingRate({ direction, value }) {
    if (direction === "markup") {
      const markup = nonnegative(value, "Markup") / 100;
      return { converted: (markup / (1 + markup)) * 100 };
    }
    const margin = percent(value, "Margin");
    return { converted: (margin / (1 - margin)) * 100 };
  }

  function salt({ mode, area, length, width, rate, bagWeight, bagPrice }) {
    const squareFeet = mode === "dimensions"
      ? nonnegative(length, "Length") * nonnegative(width, "Width")
      : nonnegative(area, "Area");
    const pounds = (squareFeet / 1000) * nonnegative(rate, "Application rate");
    const bags = ceilQuantity(pounds / positive(bagWeight, "Bag weight"));
    return finiteResults({
      squareFeet,
      pounds,
      bags,
      cost: bagPrice === null ? null : bags * nonnegative(bagPrice, "Price per bag")
    });
  }

  function cleaning({ area, beds, baths, multiplier, hourly, minutes, minimum }) {
    const baseMinutes = (nonnegative(area, "Area") / 1000) * positive(minutes, "Time per 1,000 sq ft");
    const roomMinutes = 10 * nonnegative(beds, "Bedrooms") + 20 * nonnegative(baths, "Bathrooms");
    const hours = ((baseMinutes + roomMinutes) / 60) * positive(multiplier, "Service multiplier");
    const basePrice = hours * nonnegative(hourly, "Hourly target");
    const price = Math.max(basePrice, nonnegative(minimum, "Minimum price"));
    return finiteResults({ hours, basePrice, price });
  }

  function roundHalfUpCents(centsTimesPercent) {
    // Round non-negative cent values half-up (e.g. 2500.5 -> 2501).
    return Math.round(centsTimesPercent + 1e-12);
  }

  function cohost({ revenue, cleaningFee, platformRate, commissionRate, basis }) {
    const revenueCents = Math.round(nonnegative(revenue, "Gross booking revenue") * 100);
    const cleaningCents = Math.round(nonnegative(cleaningFee, "Cleaning fee") * 100);
    if (cleaningCents > revenueCents) {
      throw new RangeError("The cleaning fee cannot exceed gross booking revenue.");
    }
    const platformPct = nonnegative(platformRate, "Platform fee percentage");
    const commissionPct = nonnegative(commissionRate, "Commission percentage");
    const platformFeeCents = roundHalfUpCents((revenueCents * platformPct) / 100);
    const commissionBaseCents = basis === "gross" ? revenueCents : revenueCents - cleaningCents;
    const commissionCents = roundHalfUpCents((commissionBaseCents * commissionPct) / 100);
    const ownerPayoutCents = revenueCents - cleaningCents - platformFeeCents - commissionCents;
    return finiteResults({
      commissionBase: commissionBaseCents / 100,
      platformFee: platformFeeCents / 100,
      commission: commissionCents / 100,
      ownerPayout: ownerPayoutCents / 100
    });
  }

  function trucking({ fixed, variable, miles, target }) {
    const monthlyCost = nonnegative(fixed, "Fixed costs") + nonnegative(variable, "Variable costs");
    const costPerMile = monthlyCost / positive(miles, "Monthly miles");
    const margin = percent(target, "Target profit margin");
    return finiteResults({
      monthlyCost,
      costPerMile,
      breakeven: ceilCent(costPerMile),
      minimumRate: ceilCent(costPerMile / (1 - margin))
    });
  }

  function evaluateLoad({ costPerMile, pay, loaded, deadhead }) {
    const tripMiles = nonnegative(loaded, "Loaded miles") + nonnegative(deadhead, "Deadhead miles");
    positive(tripMiles, "Total trip miles");
    nonnegative(pay, "Load pay");
    const tripCost = tripMiles * nonnegative(costPerMile, "Cost per mile");
    const profit = pay - tripCost;
    return finiteResults({ tripMiles, tripCost, rate: pay / tripMiles, profit });
  }

  function dilution({ ratio, volume, bottleCost, bottleSize }) {
    const concentrate = nonnegative(volume, "Container size") / (1 + nonnegative(ratio, "Water parts"));
    const water = volume - concentrate;
    const cost = bottleCost === null || bottleSize === null
      ? null
      : concentrate * (nonnegative(bottleCost, "Bottle cost") / positive(bottleSize, "Bottle size"));
    return finiteResults({ concentrate, water, cost });
  }

  function seller({ price, item, shipping, feeRate, fixedFee, target }) {
    nonnegative(price, "Sale price");
    const expenses = nonnegative(item, "Item cost") + nonnegative(shipping, "Shipping")
      + nonnegative(fixedFee, "Fixed fee");
    const fee = percent(feeRate, "Percentage fee");
    const goal = percent(target, "Target margin");
    const profit = price * (1 - fee) - expenses;
    const remaining = 1 - (fee + goal);
    let targetPrice = null;
    if (expenses === 0) {
      if (remaining >= -1e-12) {
        targetPrice = 0.01;
      }
    } else if (remaining > Number.EPSILON) {
      targetPrice = ceilCent(expenses / remaining);
    }
    return finiteResults({
      profit,
      margin: price === 0 ? null : (profit / price) * 100,
      targetPrice
    });
  }

  function seedStart({ frost, weeksBefore, transplantWeeks, maturity }) {
    if (typeof frost !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(frost)) {
      throw new RangeError("Enter your average last spring frost date.");
    }
    const year = +frost.slice(0, 4);
    const month = +frost.slice(5, 7);
    const dayOfMonth = +frost.slice(8, 10);
    if (year < 1900 || year > 2100) {
      throw new RangeError("Last spring frost year must be between 1900 and 2100.");
    }
    const day = 86400000;
    const frostMs = Date.UTC(year, month - 1, dayOfMonth);
    const check = new Date(frostMs);
    if (!Number.isFinite(frostMs) || check.getUTCFullYear() !== year
      || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== dayOfMonth) {
      throw new RangeError("Enter a valid last spring frost date.");
    }
    const indoor = nonnegative(weeksBefore, "Weeks before frost");
    if (indoor > 20) throw new RangeError("Weeks before frost must be 20 or less.");
    if (!Number.isFinite(transplantWeeks)) throw new RangeError("Transplant weeks — Enter a value.");
    if (transplantWeeks < -12 || transplantWeeks > 12) {
      throw new RangeError("Transplant weeks must be between -12 and 12.");
    }
    const daysToMaturity = nonnegative(maturity, "Days to maturity");
    if (daysToMaturity > 365) throw new RangeError("Days to maturity must be 365 or less.");
    const start = frostMs - indoor * 7 * day;
    const transplant = frostMs + transplantWeeks * 7 * day;
    if (transplant < start) throw new RangeError("Transplant date is before the indoor start date.");
    const harvest = transplant + daysToMaturity * day;
    for (const ms of [start, transplant, harvest]) {
      if (!Number.isFinite(ms) || Number.isNaN(new Date(ms).getTime())) {
        throw new RangeError("Calculated date is outside the valid range.");
      }
    }
    return finiteResults({ start, transplant, harvest, indoorWeeks: (transplant - start) / (7 * day) });
  }

  function floristRecipe({ stemCost, flowerMarkup, hardgoodsCost, hardgoodsMarkup, laborRate }) {
    const flowerRetail = nonnegative(stemCost, "Stem cost total")
      * nonnegative(flowerMarkup, "Flower markup multiplier");
    const hardgoodsRetail = nonnegative(hardgoodsCost, "Hardgoods cost")
      * nonnegative(hardgoodsMarkup, "Hardgoods markup");
    const labor = flowerRetail * (nonnegative(laborRate, "Labor percentage") / 100);
    const totalRetail = flowerRetail + hardgoodsRetail + labor;
    return finiteResults({ flowerRetail, hardgoodsRetail, labor, totalRetail });
  }

  function bakeryPricing({
    ingredients, units, laborMinutes, hourlyWage, overheadRate, packaging, targetMargin
  }) {
    const ing = nonnegative(ingredients, "Ingredient cost per batch");
    const batchUnits = positive(units, "Units per batch");
    const laborCost = (nonnegative(laborMinutes, "Labor minutes per batch") / 60)
      * nonnegative(hourlyWage, "Hourly wage");
    const overheadPct = nonnegative(overheadRate, "Overhead percentage") / 100;
    const pack = nonnegative(packaging, "Packaging per unit");
    const margin = percent(targetMargin, "Target profit margin");
    const costPerUnit = ((ing + laborCost) * (1 + overheadPct)) / batchUnits + pack;
    const suggestedPrice = costPerUnit / (1 - margin);
    const roundedPrice = ceilQuantity(suggestedPrice * 4) / 4;
    return finiteResults({ laborCost, costPerUnit, suggestedPrice, roundedPrice });
  }

  const calculators = {
    markupComparison, convertPricingRate, salt, cleaning, cohost,
    trucking, evaluateLoad, dilution, seller, seedStart,
    floristRecipe, bakeryPricing
  };

  if (typeof module === "object" && module.exports) module.exports = calculators;
  if (typeof window !== "undefined") window.TradesheetCalc = calculators;
})();
