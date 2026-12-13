const maxPriceCents = 100_000_000;
const bytesPerTB = 1e12;
const bytesPerTiB = 2 ** 40;

export function estimateNas({ budgetCents, enclosureCents, pricePerDriveCents, capacityPerDriveTB, mode, shippingCents = 0, accessoryCents = 0, taxBps = 0 }) {
  for (const [name, cents] of Object.entries({ budgetCents, enclosureCents, pricePerDriveCents, shippingCents, accessoryCents })) {
    if (!Number.isSafeInteger(cents) || cents < 0 || cents > maxPriceCents) {
      throw new RangeError(`${name} must be a whole number of cents from 0 to 100,000,000.`);
    }
  }

  if (!Number.isFinite(capacityPerDriveTB) || capacityPerDriveTB <= 0 || capacityPerDriveTB > 1000) {
    throw new RangeError("Drive capacity must be greater than 0 and no more than 1000 TB.");
  }

  if (mode !== "basic" && mode !== "raid1") {
    throw new RangeError('Mode must be "basic" or "raid1".');
  }

  const driveCount = mode === "raid1" ? 2 : 1;
  const driveCostCents = driveCount * pricePerDriveCents;
  const subtotalCents = enclosureCents + driveCostCents;

  if (!Number.isInteger(taxBps) || taxBps < 0 || taxBps > 10000) {
    throw new RangeError("Enter a tax rate from 0 to 100 percent in basis points.");
  }
  const tax = base => Math.round(base * taxBps / 10000);
  const taxable = subtotalCents + accessoryCents;
  const taxCents = tax(taxable);
  const totalCents = taxable + taxCents + shippingCents;
  const withoutBox = driveCostCents + accessoryCents;
  const atPrice = price => withoutBox + price + tax(withoutBox + price) + shippingCents;
  // Find the highest whole-cent price that fits, including rounded tax.
  let low = 0, high = budgetCents;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (atPrice(mid) <= budgetCents) low = mid;
    else high = mid - 1;
  }
  return {
    taxCents, totalCents,
    perTBCents: Math.round(totalCents / capacityPerDriveTB),
    minOverageCents: Math.max(0, atPrice(0) - budgetCents),
    enclosureBudgetCents: low,
    driveCount,
    driveCostCents,
    subtotalCents,
    drivesOverBudgetCents: Math.max(0, driveCostCents - budgetCents),
    headroomCents: budgetCents - totalCents,
    rawTB: driveCount * capacityPerDriveTB,
    usableTB: capacityPerDriveTB,
    usableTiB: capacityPerDriveTB * bytesPerTB / bytesPerTiB,
  };
}
