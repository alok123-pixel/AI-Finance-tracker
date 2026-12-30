const USER_EMAIL = 'cypress.user@fintrack.test';
const USER_PASSWORD = 'CypressTest@123';

describe('Dashboard, Categories & Transactions (Full-Stack E2E)', () => {
  beforeEach(() => {
    cy.loginByApi(USER_EMAIL, USER_PASSWORD);
  });

  it('loads the Dashboard and redirects to landing page when clicking brand logo', () => {
    cy.visit('/dashboard');
    cy.contains('Overview').should('be.visible');
    cy.get('aside a[href="/"]').first().click();
    cy.location('pathname').should('eq', '/');
  });

  it('switches All / Expense / Income pills and creates & deletes a custom category', () => {
    const catName = `Cypress Cat ${Date.now()}`;
    cy.visit('/categories');

    // Sliding pill filter checks
    cy.contains('button', /^expense$/i).click();
    cy.contains('button', /^income$/i).click();
    cy.contains('button', /^all$/i).click();

    // Create custom category
    cy.contains('button', 'New Category').click();
    cy.get('input[placeholder="e.g., Pet Care, Side Hustle"]').type(catName);
    cy.get('form button[type="submit"]').click();

    cy.contains(catName).should('be.visible');

    // Delete the created custom category
    cy.on('window:confirm', () => true);
    cy.get(`button[aria-label="Delete ${catName}"]`).click();
    cy.contains(catName).should('not.exist');
  });

  it('creates, searches, and deletes a transaction via Add Transaction modal', () => {
    const txDesc = `Cypress Coffee ${Date.now()}`;
    cy.visit('/transactions');

    cy.contains('button', 'Add Transaction').click();

    // Toggle Expense <-> Income inside modal, then settle on Expense
    cy.get('form').within(() => {
      cy.contains('button', /^Income$/i).click();
      cy.contains('button', /^Expense$/i).click();
      cy.get('input[placeholder="0.00"]').clear().type('250');
      cy.get('input[placeholder*="Starbucks iced latte"]').type(txDesc);
      cy.get('button[type="submit"]').click();
    });

    cy.contains(txDesc).should('be.visible');

    // Filter by search
    cy.get('input[placeholder="Search description or notes..."]').clear().type(txDesc);
    cy.contains(txDesc).should('be.visible');

    // Delete test transaction
    cy.on('window:confirm', () => true);
    cy.contains('tr', txDesc)
      .find('button[aria-label="Delete transaction"]')
      .click();
    cy.contains(txDesc).should('not.exist');
  });
});
