/** Households used to test Kaddy: they and their accounts are left out of the admin dashboard. */
const TEST_HOUSEHOLDS = new Set([
  "iRYCbaydvz7GYhucPo5J", // KaddyTest
]);

export const isTestHousehold = (hid: string | undefined) => !!hid && TEST_HOUSEHOLDS.has(hid);
