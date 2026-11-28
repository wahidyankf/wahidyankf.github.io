Feature: Accessibility

  As a visitor with accessibility needs using wahidyankf-web
  I want the site to follow WCAG 2.1 AA guidelines
  So that I can navigate and read content using assistive technologies

  Background:
    Given the app is running

  # Behaviour: GH-007
  Scenario: Home page has zero axe-core WCAG 2.1 AA violations
    When a visitor opens the home page
    Then an axe-core scan against WCAG 2.1 AA reports zero violations

  # Behaviour: GH-007
  Scenario: CV page has zero axe-core WCAG 2.1 AA violations
    When a visitor opens the CV page
    Then an axe-core scan against WCAG 2.1 AA reports zero violations

  # Behaviour: GH-007
  Scenario: Every page has exactly one H1
    When a visitor opens any of the home, CV, or personal-projects pages
    Then each of those pages has exactly one H1 element

  # Behaviour: GH-007
  Scenario: Interactive controls expose accessible names
    When a visitor opens the home page
    Then the theme toggle button exposes an aria-label
    And every navigation link exposes link text or an aria-label

  # Behaviour: GH-007
  Scenario: An unknown page says in its title that it was not found
    When a visitor opens an address the site does not have
    Then the page title says the page was not found
