import assert from "node:assert/strict";
import calc from "./calc.js";

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.000001, `Expected ${expected}, received ${actual}`);
}

const sellerExample = { price: 50, item: 20, shipping: 5, feeRate: 10, fixedFee: 0.3, target: 30 };

const cases = {
  "Markup vs margin and directory example"() {
    const result = calc.markupComparison({ cost: 100, rate: 25 });
    close(result.markupPrice, 125);
    close(result.marginPrice, 133.3333333333);
    close(result.difference, 8.3333333333);
    close(calc.convertPricingRate({ direction: "markup", value: 25 }).converted, 20);
    close(calc.convertPricingRate({ direction: "margin", value: 20 }).converted, 25);
    close(calc.convertPricingRate({ direction: "markup", value: 150 }).converted, 60);
  },
  "Rock salt worked example"() {
    const values = { rate: 15, bagWeight: 50, bagPrice: 12 };
    const expected = { squareFeet: 5000, pounds: 75, bags: 2, cost: 24 };
    assert.deepEqual(calc.salt({ ...values, mode: "area", area: 5000 }), expected);
    assert.deepEqual(calc.salt({ ...values, mode: "dimensions", length: 100, width: 50 }), expected);
  },
  "House cleaning worked example"() {
    const inputs = { area: 1500, beds: 3, baths: 2, multiplier: 1.5, hourly: 60, minutes: 60, minimum: 260 };
    assert.deepEqual(calc.cleaning(inputs), { hours: 4, basePrice: 240, price: 260 });
    assert.equal(calc.cleaning({ ...inputs, minimum: 200 }).price, 240);
  },
  "Co-host worked example on both bases"() {
    const inputs = { revenue: 1000, cleaningFee: 150, platformRate: 3, commissionRate: 20 };
    assert.deepEqual(calc.cohost({ ...inputs, basis: "net" }),
      { commissionBase: 850, platformFee: 30, commission: 170, ownerPayout: 650 });
    assert.deepEqual(calc.cohost({ ...inputs, basis: "gross" }),
      { commissionBase: 1000, platformFee: 30, commission: 200, ownerPayout: 620 });
    assert.deepEqual(calc.cohost({ revenue: 100.02, cleaningFee: 0, platformRate: 25, commissionRate: 25, basis: "gross" }),
      { commissionBase: 100.02, platformFee: 25.01, commission: 25.01, ownerPayout: 50 });
  },
  "Trucking and load worked example"() {
    const result = calc.trucking({ fixed: 5500, variable: 6500, miles: 8000, target: 20 });
    assert.deepEqual(result, { monthlyCost: 12000, costPerMile: 1.5, breakeven: 1.5, minimumRate: 1.88 });
    const load = calc.evaluateLoad({ costPerMile: result.costPerMile, pay: 800, loaded: 400, deadhead: 50 });
    assert.equal(load.tripMiles, 450);
    assert.equal(load.tripCost, 675);
    assert.equal(load.profit, 125);
    close(load.rate, 1.7777777778);
  },
  "Detailing dilution worked example"() {
    assert.deepEqual(calc.dilution({ ratio: 9, volume: 32, bottleCost: 20, bottleSize: 128 }),
      { concentrate: 3.2, water: 28.8, cost: 0.5 });
  },
  "Online seller worked example"() {
    const result = calc.seller(sellerExample);
    close(result.profit, 19.7);
    close(result.margin, 39.4);
    assert.equal(result.targetPrice, 42.17);
    const achieved = calc.seller({ ...sellerExample, price: result.targetPrice });
    assert.ok(achieved.margin >= sellerExample.target);
    assert.ok(calc.seller({ ...sellerExample, price: result.targetPrice - 0.01 }).margin < sellerExample.target);
    const zeroCost = { price: 0, item: 0, shipping: 0, feeRate: 20, fixedFee: 0, target: 30 };
    assert.equal(calc.seller(zeroCost).targetPrice, 0.01);
    assert.equal(calc.seller({ ...zeroCost, target: 80 }).targetPrice, 0.01);
    assert.equal(calc.seller({ ...zeroCost, target: 80.01 }).targetPrice, null);
  },
  "Seed starting worked example"() {
    const r = calc.seedStart({ frost: "2027-04-15", weeksBefore: 6, transplantWeeks: 2, maturity: 75 });
    assert.equal(new Date(r.start).toISOString().slice(0, 10), "2027-03-04");
    assert.equal(new Date(r.transplant).toISOString().slice(0, 10), "2027-04-29");
    assert.equal(new Date(r.harvest).toISOString().slice(0, 10), "2027-07-13");
    assert.equal(r.indoorWeeks, 8);
    const l = calc.seedStart({ frost: "2027-04-15", weeksBefore: 7, transplantWeeks: -3, maturity: 45 });
    assert.equal(new Date(l.start).toISOString().slice(0, 10), "2027-02-25");
    assert.equal(new Date(l.transplant).toISOString().slice(0, 10), "2027-03-25");
    assert.throws(() => calc.seedStart({ frost: "", weeksBefore: 6, transplantWeeks: 2, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-04-15", weeksBefore: 1, transplantWeeks: -3, maturity: 45 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-04-15", weeksBefore: 6, transplantWeeks: null, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "0099-04-15", weeksBefore: 6, transplantWeeks: 2, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "1899-04-15", weeksBefore: 6, transplantWeeks: 2, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2101-04-15", weeksBefore: 6, transplantWeeks: 2, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-02-29", weeksBefore: 6, transplantWeeks: 2, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-04-15", weeksBefore: 21, transplantWeeks: 2, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-04-15", weeksBefore: 6, transplantWeeks: 13, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-04-15", weeksBefore: 6, transplantWeeks: -13, maturity: 75 }), RangeError);
    assert.throws(() => calc.seedStart({ frost: "2027-04-15", weeksBefore: 6, transplantWeeks: 2, maturity: 366 }), RangeError);
  },
  "Wedding florist recipe worked example"() {
    const result = calc.floristRecipe({
      stemCost: 93, flowerMarkup: 3.0, hardgoodsCost: 18, hardgoodsMarkup: 2.0, laborRate: 25
    });
    assert.deepEqual(result, { flowerRetail: 279, hardgoodsRetail: 36, labor: 69.75, totalRetail: 384.75 });
  },
  "Home bakery pricing worked example"() {
    const result = calc.bakeryPricing({
      ingredients: 2.55, units: 2, laborMinutes: 20, hourlyWage: 22,
      overheadRate: 12, packaging: 0.45, targetMargin: 55
    });
    close(result.laborCost, 22 / 3);
    close(result.costPerUnit, 5.9846666667);
    close(result.suggestedPrice, 13.2992592593);
    assert.equal(result.roundedPrice, 13.5);
  },
  "Mileage deduction worked example"() {
    const result = calc.mileageDeduction({ miles: 1000, rate: 0.76, parkingTolls: 25 });
    assert.deepEqual(result, { mileageAmount: 760, deduction: 785 });
    assert.throws(() => calc.mileageDeduction({ miles: -1, rate: 0.76, parkingTolls: 0 }), RangeError);
  },
  "Quarterly estimated tax 2027 worked examples"() {
    assert.equal(calc.federalIncomeTax(60000, "single"), 7741.5);
    const single = calc.quarterlyTax({
      netProfit: 85000, filingStatus: "single", otherIncome: 0, stateRate: 0, paymentsMade: 0
    });
    assert.equal(single.seBase, 78497.5);
    assert.equal(single.seTax, 12010.12);
    assert.equal(single.halfSe, 6005.06);
    assert.equal(single.taxableIncome, 62394.94);
    assert.equal(single.incomeTax, 8268.39);
    assert.equal(single.stateTax, 0);
    assert.equal(single.totalTax, 20278.51);
    assert.equal(single.remainingTax, 20278.51);
    assert.equal(single.quarterlyPayment, 5069.63);
    const withStateAndPaid = calc.quarterlyTax({
      netProfit: 85000, filingStatus: "mfj", otherIncome: 20000, stateRate: 5, paymentsMade: 4000
    });
    assert.equal(withStateAndPaid.stateTax, 4250);
    assert.ok(withStateAndPaid.remainingTax < withStateAndPaid.totalTax);
    assert.throws(() => calc.quarterlyTax({
      netProfit: 85000, filingStatus: "invalid", otherIncome: 0, stateRate: 0, paymentsMade: 0
    }), RangeError);
  },
  "Zero, blank, and out-of-range inputs"() {
    const salt = { area: 0, rate: 15, bagWeight: 50, bagPrice: null };
    assert.deepEqual(calc.salt(salt), { squareFeet: 0, pounds: 0, bags: 0, cost: null });
    assert.throws(() => calc.salt({ ...salt, bagWeight: 0 }), RangeError);
    assert.throws(() => calc.markupComparison({ cost: null, rate: 25 }), RangeError);
    assert.throws(() => calc.markupComparison({ cost: 1, rate: 100 }), RangeError);
    assert.throws(() => calc.cohost({ revenue: 0, cleaningFee: 5, platformRate: 0, commissionRate: 0 }), RangeError);
    assert.throws(() => calc.trucking({ fixed: 1, variable: 1, miles: 0, target: 0 }), RangeError);
    assert.throws(() => calc.evaluateLoad({ costPerMile: 1, pay: 0, loaded: 0, deadhead: 0 }), RangeError);
    assert.deepEqual(calc.dilution({ ratio: 0, volume: 32, bottleCost: null, bottleSize: null }),
      { concentrate: 32, water: 0, cost: null });
    assert.equal(calc.dilution({ ratio: 9, volume: 32, bottleCost: 20, bottleSize: null }).cost, null);
    assert.equal(calc.seller({ ...sellerExample, price: 0 }).margin, null);
    assert.equal(calc.seller({ ...sellerExample, feeRate: 58.6, target: 41.4 }).targetPrice, null);
    assert.deepEqual(calc.floristRecipe({
      stemCost: 0, flowerMarkup: 3, hardgoodsCost: 0, hardgoodsMarkup: 2, laborRate: 0
    }), { flowerRetail: 0, hardgoodsRetail: 0, labor: 0, totalRetail: 0 });
    assert.throws(() => calc.floristRecipe({
      stemCost: null, flowerMarkup: 3, hardgoodsCost: 18, hardgoodsMarkup: 2, laborRate: 25
    }), RangeError);
    assert.throws(() => calc.floristRecipe({
      stemCost: -1, flowerMarkup: 3, hardgoodsCost: 18, hardgoodsMarkup: 2, laborRate: 25
    }), RangeError);
    assert.deepEqual(calc.bakeryPricing({
      ingredients: 0, units: 1, laborMinutes: 0, hourlyWage: 22,
      overheadRate: 12, packaging: 0, targetMargin: 55
    }), { laborCost: 0, costPerUnit: 0, suggestedPrice: 0, roundedPrice: 0 });
    assert.throws(() => calc.bakeryPricing({
      ingredients: 2.55, units: 0, laborMinutes: 20, hourlyWage: 22,
      overheadRate: 12, packaging: 0.45, targetMargin: 55
    }), RangeError);
    assert.throws(() => calc.bakeryPricing({
      ingredients: null, units: 2, laborMinutes: 20, hourlyWage: 22,
      overheadRate: 12, packaging: 0.45, targetMargin: 55
    }), RangeError);
    assert.throws(() => calc.bakeryPricing({
      ingredients: 2.55, units: 2, laborMinutes: -5, hourlyWage: 22,
      overheadRate: 12, packaging: 0.45, targetMargin: 55
    }), RangeError);
    assert.throws(() => calc.bakeryPricing({
      ingredients: 2.55, units: 2, laborMinutes: 20, hourlyWage: 22,
      overheadRate: 12, packaging: 0.45, targetMargin: 100
    }), RangeError);
  }
};

let failures = 0;
for (const [name, run] of Object.entries(cases)) {
  try {
    run();
    console.log("PASS " + name);
  } catch (error) {
    failures++;
    console.error("FAIL " + name, error);
  }
}
if (failures) process.exitCode = 1;
