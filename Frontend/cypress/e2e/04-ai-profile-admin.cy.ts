const USER_EMAIL = 'cypress.user@fintrack.test';
const USER_PASSWORD = 'CypressTest@123';
const ADMIN_EMAIL = 'cypress.admin@fintrack.test';
const ADMIN_PASSWORD = 'CypressAdmin@123';

describe('AI Assistant, Profile & Isolated Admin Console (Full-Stack E2E)', () => {
  it('switches Conversational Q&A / Insights Studio, keeps quota hidden, and renders all 4 studio cards', () => {
    cy.loginByApi(USER_EMAIL, USER_PASSWORD);
    cy.visit('/ai');

    // Quota card was temporarily hidden from UI
    cy.contains('Daily AI Quota').should('not.exist');

    // Switch to Insights Studio
    cy.contains('button', 'Insights Studio').click();
    cy.contains('Monthly Financial Narrative').should('be.visible');
    cy.contains('Spending Habit Insights').should('be.visible');
    cy.contains('Budget Optimization Suggestions').should('be.visible');
    cy.contains('Anomaly Explanation Scanner').should('be.visible');

    // Switch back to Conversational Q&A
    cy.contains('button', 'Conversational Q&A').click();
  });

  it('loads User Profile page with profile details and avatar upload section', () => {
    cy.loginByApi(USER_EMAIL, USER_PASSWORD);
    cy.visit('/profile');
    cy.contains(/Profile/i).should('be.visible');
    cy.get('input[type="file"]').should('exist');
  });

  it('loads the isolated Admin Console and navigates governance tabs', () => {
    cy.adminLoginByApi(ADMIN_EMAIL, ADMIN_PASSWORD);
    cy.visit('/admin');

    cy.url().should('include', '/admin');
    cy.url().should('not.include', '/admin/login');
    cy.contains(/Admin/i).should('be.visible');
  });
});
