Feature: Page not found

  As a visitor to wahidyankf-web
  I want an address the site does not have to say so
  So that I know the link is broken rather than the whole site being down

  Background:
    Given the app is running

  # Behaviour: GH-012
  Scenario: An unknown address shows the page-not-found message
    When a visitor opens an address the site does not have
    Then the page shows "404: This page could not be found."
    And the browser tab is titled as a page that was not found
