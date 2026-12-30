const USER_EMAIL = 'cypress.user@fintrack.test';
const USER_PASSWORD = 'CypressTest@123';
const ADMIN_EMAIL = 'cypress.admin@fintrack.test';
const ADMIN_PASSWORD = 'CypressAdmin@123';

describe('Landing Page, Auth & Portal Isolation (Full-Stack E2E)', () => {
  beforeEach(() => {
    cy.visit('/');
    cy.clearAuthStorage();
  });

  it('renders the landing page with brand, FAQ, footer, and admin portal link', () => {
    cy.contains('FinTrack').should('be.visible');
    cy.contains(/Frequently Asked Questions|FAQ/i).scrollIntoView().should('be.visible');
    cy.get('footer').scrollIntoView().should('be.visible');
    cy.get('a[href="/admin/login"]').should('exist');
  });

  it('redirects unauthenticated visitors away from protected user and admin routes', () => {
    cy.visit('/dashboard');
    cy.url().should('include', '/login');

    cy.visit('/admin');
    cy.url().should('include', '/admin/login');
  });

  it('logs in a verified user via the /login UI and reaches /dashboard', () => {
    cy.visit('/login');
    cy.get('input[type="email"]').clear().type(USER_EMAIL);
    cy.get('input[type="password"]').clear().type(USER_PASSWORD);
    cy.get('button[type="submit"]').click();

    cy.url().should('include', '/dashboard');
    cy.contains('Dashboard').should('be.visible');

    // User account must not have access to isolated /admin route
    cy.visit('/admin');
    cy.url().should('include', '/admin/login');
  });

  it('logs in an admin via /admin/login and reaches the isolated /admin console', () => {
    cy.visit('/admin/login');
    cy.get('input[type="email"]').clear().type(ADMIN_EMAIL);
    cy.get('input[type="password"]').clear().type(ADMIN_PASSWORD);
    cy.get('button[type="submit"]').click();

    cy.url().should('include', '/admin');
    cy.url().should('not.include', '/admin/login');
  });
});
