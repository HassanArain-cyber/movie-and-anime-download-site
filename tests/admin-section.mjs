export async function chooseAdminSection(page, value) {
  await page.getByRole("combobox", { name: "Section", exact: true }).click();
  await page.getByRole("listbox", { name: "Section", exact: true }).locator(`[role="option"][data-value="${value}"]`).click();
}
