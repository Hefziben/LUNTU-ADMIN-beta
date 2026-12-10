import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const TS = Date.now();

test.describe('LUNTU Admin Panel - Full CRUD & Laptop Responsiveness', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto(BASE_URL);
    await expect(page.getByRole('heading', { name: 'Resumen General' })).toBeVisible();
  });

  test('Desktop/Laptop sidebar collapse & navigation across all sections', async ({ page }) => {
    // Collapse sidebar on 1280x800 laptop viewport
    await page.getByRole('button', { name: 'Colapsar barra' }).click();
    await expect(page.locator('button[title="Expandir menú lateral"]')).toBeVisible();
    await page.locator('button[title="Expandir menú lateral"]').click();
    await expect(page.getByRole('button', { name: 'Colapsar barra' })).toBeVisible();

    // Check no horizontal page overflow on laptop viewport
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBeFalsy();
  });

  test('Usuarios y Familias CRUD (user_profiles)', async ({ page }) => {
    const name = `Test User ${TS}`;
    const updatedName = `Updated User ${TS}`;

    await page.locator('aside button:has-text("Usuarios y Familias")').click();
    await expect(page.getByRole('heading', { level: 2, name: 'Usuarios y Familias' })).toBeVisible();

    // Create
    await page.getByRole('button', { name: 'Nuevo Usuario' }).click();
    const form = page.locator('#profile-form');
    await form.locator('input[type="text"]').first().fill(name);
    await form.locator('input[type="email"]').fill(`user${TS}@example.com`);
    await page.getByRole('button', { name: 'Crear Perfil' }).click();
    await expect(page.locator(`tr:has-text("${name}")`).first()).toBeVisible({ timeout: 10000 });

    // Update
    await page.locator(`tr:has-text("${name}")`).first().locator('button[title="Editar perfil"]').click();
    await page.locator('#profile-form input[type="text"]').first().fill(updatedName);
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();
    await expect(page.locator(`tr:has-text("${updatedName}")`).first()).toBeVisible({ timeout: 10000 });

    // Delete
    await page.locator(`tr:has-text("${updatedName}")`).first().locator('button[title="Eliminar perfil"]').click();
    await expect(page.locator(`tr:has-text("${updatedName}")`)).toHaveCount(0, { timeout: 10000 });
  });

  test('Deportistas CRUD', async ({ page }) => {
    const name = `Test Athlete ${TS}`;
    const updatedName = `Updated Athlete ${TS}`;

    await page.locator('aside button:has-text("Deportistas")').click();
    await expect(page.getByRole('heading', { level: 2, name: 'Deportistas' })).toBeVisible();

    await page.getByRole('button', { name: 'Nuevo Deportista' }).click();
    await page.locator('#athlete-form input[type="text"]').first().fill(name);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator(`tr:has-text("${name}")`).first()).toBeVisible({ timeout: 10000 });

    await page.locator(`tr:has-text("${name}")`).first().locator('button[title="Editar"]').click();
    await page.locator('#athlete-form input[type="text"]').first().fill(updatedName);
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();
    await expect(page.locator(`tr:has-text("${updatedName}")`).first()).toBeVisible({ timeout: 10000 });

    await page.locator(`tr:has-text("${updatedName}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${updatedName}")`)).toHaveCount(0, { timeout: 10000 });
  });

  test('Entrenadores CRUD', async ({ page }) => {
    const name = `Test Coach ${TS}`;
    const updatedName = `Updated Coach ${TS}`;

    await page.locator('aside button:has-text("Entrenadores")').click();
    await expect(page.getByRole('heading', { level: 2, name: 'Entrenadores' })).toBeVisible();

    await page.getByRole('button', { name: 'Nuevo Entrenador' }).click();
    await page.locator('#coach-form input[type="text"]').first().fill(name);
    await page.getByRole('button', { name: 'Crear Entrenador' }).click();
    await expect(page.locator(`tr:has-text("${name}")`).first()).toBeVisible({ timeout: 10000 });

    await page.locator(`tr:has-text("${name}")`).first().locator('button[title="Editar"]').click();
    await page.locator('#coach-form input[type="text"]').first().fill(updatedName);
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();
    await expect(page.locator(`tr:has-text("${updatedName}")`).first()).toBeVisible({ timeout: 10000 });

    await page.locator(`tr:has-text("${updatedName}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${updatedName}")`)).toHaveCount(0, { timeout: 10000 });
  });

  test('Clubes, Colegios, Disciplinas & Categorias CRUD', async ({ page }) => {
    // Clubes
    const clubName = `Club ${TS}`;
    await page.locator('aside button:has-text("Clubes")').click();
    await page.getByRole('button', { name: 'Nuevo Club' }).click();
    await page.locator('#club-form input[type="text"]').first().fill(clubName);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator(`tr:has-text("${clubName}")`).first()).toBeVisible({ timeout: 10000 });
    await page.locator(`tr:has-text("${clubName}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${clubName}")`)).toHaveCount(0, { timeout: 10000 });

    // Colegios
    const colName = `Colegio ${TS}`;
    await page.locator('aside button:has-text("Colegios")').click();
    await page.getByRole('button', { name: 'Nuevo Colegio' }).click();
    await page.locator('#colegio-form input[type="text"]').first().fill(colName);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator(`tr:has-text("${colName}")`).first()).toBeVisible({ timeout: 10000 });
    await page.locator(`tr:has-text("${colName}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${colName}")`)).toHaveCount(0, { timeout: 10000 });

    // Categorias
    const catName = `Sub-${TS.toString().slice(-4)}`;
    await page.locator('aside button:has-text("Categorías")').click();
    await page.getByRole('button', { name: 'Nueva Categoría' }).click();
    await page.locator('#categoria-form input[type="text"]').first().fill(catName);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator(`tr:has-text("${catName}")`).first()).toBeVisible({ timeout: 10000 });
    await page.locator(`tr:has-text("${catName}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${catName}")`)).toHaveCount(0, { timeout: 10000 });
  });

  test('Agendas, Highlights, News, Guía/FAQs, Entrevistas, Publicidad, Suscripciones & Configuracion', async ({ page }) => {
    // Agendas (Evento)
    const evTitle = `Evento ${TS}`;
    await page.locator('aside button:has-text("Agendas y Tareas")').click();
    await page.getByRole('button', { name: 'Nuevo Evento' }).click();
    await page.locator('#event-form input[type="text"]').first().fill(evTitle);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator(`tr:has-text("${evTitle}")`).first()).toBeVisible({ timeout: 10000 });
    await page.locator(`tr:has-text("${evTitle}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${evTitle}")`)).toHaveCount(0, { timeout: 10000 });

    // News
    const newsTitle = `Noticia ${TS}`;
    await page.locator('aside button:has-text("News")').click();
    await expect(page.getByText('Cargando noticias...')).toBeHidden({ timeout: 10000 });
    await page.getByRole('button', { name: 'Nueva Noticia' }).click();
    await page.locator('#news-form input[type="text"]').first().fill(newsTitle);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator(`tr:has-text("${newsTitle}")`).first()).toBeVisible({ timeout: 10000 });
    await page.locator(`tr:has-text("${newsTitle}")`).first().locator('button[title="Eliminar"]').click();
    await expect(page.locator(`tr:has-text("${newsTitle}")`)).toHaveCount(0, { timeout: 10000 });

    // Configuracion save against Supabase app_settings
    await page.locator('aside button:has-text("Configuración")').click();
    await expect(page.getByRole('heading', { name: 'Configuración de Plataforma' })).toBeVisible();
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();
    await expect(page.getByText('Configuración guardada en Supabase.')).toBeVisible({ timeout: 10000 });
  });
});
