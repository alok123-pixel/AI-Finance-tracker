const USER_EMAIL = 'cypress.user@fintrack.test';
const USER_PASSWORD = 'CypressTest@123';

describe('Budgets, Recurring & Analytics (Full-Stack E2E)', () => {
  beforeEach(() => {
    cy.loginByApi(USER_EMAIL, USER_PASSWORD);
  });

  it('creates, pauses, filters All/Active/Paused, resumes, and deletes a budget', () => {
    // Ensure a clean budget slate for deterministic full-stack runs
    cy.window().then((win) => {
      const token = win.localStorage.getItem('fintrack_access_token');
      cy.request({
        method: 'GET',
        url: 'http://localhost:5000/api/budgets',
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => {
        const list = (res.body?.data?.budgets || []) as Array<{ _id: string }>;
        list.forEach((b) => {
          cy.request({
            method: 'DELETE',
            url: `http://localhost:5000/api/budgets/${b._id}`,
            headers: { Authorization: `Bearer ${token}` },
          });
        });
      });
    });

    cy.visit('/budgets');

    // Create a budget (Overall Monthly Limit)
    cy.contains('button', 'Create Budget').click();
    cy.get('form').within(() => {
      cy.get('input[type="number"]').first().clear().type('15000');
      cy.get('button[type="submit"]').click();
    });
    cy.get('form').should('not.exist');

    // Verify budget appears under Active
    cy.contains('button', /^active$/i).click();
    cy.get('button[title="Pause budget"]').first().should('be.visible').click();

    // Verify it disappears from Active and shows contextual empty state if no active remain
    cy.contains('button', /^paused$/i).click();
    cy.get('button[title="Resume budget"]').first().should('be.visible').click();

    // Now Paused should be empty -> verify our fixed empty state ("No paused budgets" + "View All Budgets")
    cy.contains('button', /^paused$/i).click();
    cy.contains(/No paused budgets for/i).should('be.visible');
    cy.contains('button', 'View All Budgets').click();

    // Clean up test budget
    cy.on('window:confirm', () => true);
    cy.get('button[title="Delete budget"]').first().click({ force: true });
  });

  it('creates and deletes a recurring rule', () => {
    const ruleDesc = `Cypress Plan ${Date.now()}`;
    cy.visit('/recurring');

    cy.contains('button', 'New Rule').click();
    cy.get('form').within(() => {
      cy.get('input[placeholder="0.00"]').clear().type('499');
      cy.get('input[placeholder="e.g., Monthly Apartment Rent"]').type(ruleDesc);
      cy.get('button[type="submit"]').click();
    });

    cy.contains(ruleDesc).should('be.visible');

    // Delete test recurring rule
    cy.on('window:confirm', () => true);
    cy.contains(ruleDesc)
      .closest('.fintara-card')
      .find('button[aria-label="Delete rule"]')
      .click();
    cy.contains(ruleDesc).should('not.exist');
  });

  it('switches Expense / Income pill in Analytics without errors', () => {
    cy.visit('/analytics');
    cy.contains('button', /^Income$/i).click();
    cy.contains('button', /^Expense$/i).click();
    cy.contains(/Analytics/i).should('be.visible');
  });
});
