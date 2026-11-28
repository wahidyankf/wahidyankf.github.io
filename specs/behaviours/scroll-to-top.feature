Feature: Scroll to top

  As a visitor to wahidyankf-web
  I want a way back to the top of a long page
  So that I can return to the start without scrolling by hand

  Background:
    Given the app is running

  # Behaviour: GH-008
  Scenario: The scroll-to-top button appears after scrolling down and returns the visitor to the top
    When a visitor opens a page
    Then no scroll-to-top button is shown
    When the visitor scrolls down the page
    Then a scroll-to-top button is shown
    When the visitor clicks the scroll-to-top button
    Then the page scrolls back to the top
