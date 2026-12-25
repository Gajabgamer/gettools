import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { Buffer } from 'buffer';
import path from 'path';

async function sample(width: number) {
  const doc = await PDFDocument.create();
  doc.addPage([width, 500]);
  return {
    name: width + '.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save())
  };
}

test('merge respects the revised order and can start over', async ({
  page
}) => {
  await page.goto('/pdf/merge-pdf');
  const panel = page.locator('[data-upload-panel]');
  await expect(panel).toBeVisible();
  await expect(page.getByText('Result will appear here')).toHaveCount(0);
  await panel
    .locator('input')
    .setInputFiles([await sample(240), await sample(300)]);
  await page.getByRole('button', { name: 'Move up 300.pdf' }).click();
  await page.getByRole('button', { name: 'Merge PDF', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download', exact: true }).click()
  ]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream())
    chunks.push(chunk);
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((sheet) => sheet.getWidth())).toEqual([
    300, 240
  ]);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(panel).toBeVisible();
});

test('mobile resize reveals controls after selection and transfers to compression', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/image-generic/resize');
  const panel = page.locator('[data-upload-panel]');
  await expect(panel.getByRole('button')).toBeInViewport();
  await expect(page.getByTestId('width-input')).toHaveCount(0);
  await panel
    .locator('input')
    .setInputFiles(path.resolve('public/favicon-96x96.png'));
  await page.getByTestId('width-input').fill('48');
  await page
    .getByRole('button', { name: 'Resize images', exact: true })
    .click();
  await page.getByRole('button', { name: 'Compress', exact: true }).click();
  await expect(page).toHaveURL(/image-generic\/compress$/);
  await expect(
    page.getByRole('button', { name: 'Compress images', exact: true })
  ).toBeEnabled({ timeout: 15000 });
  await expect(panel).toHaveCount(0);
});
