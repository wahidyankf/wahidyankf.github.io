Feature: Search

  As a visitor to wahidyankf-web
  I want to filter portfolio content by keyword
  So that I can find specific skills, languages, or frameworks quickly

  Background:
    Given the app is running

  # Behaviour: GH-004
  Scenario: Typing a term updates the URL query string
    When a visitor opens the home page
    And the visitor types "TypeScript" in the search input
    Then the URL becomes /?search=TypeScript

  # Behaviour: GH-004
  Scenario: Matching content is highlighted with a yellow mark
    When a visitor opens the home page with search term "TypeScript"
    Then the matching pill wraps "TypeScript" in a mark element

  # Behaviour: GH-004
  Scenario: Non-matching About Me shows a placeholder
    When a visitor opens the home page with search term "NoSuchTerm"
    Then the About Me card shows "No matching content in the About Me section."

  # Behaviour: GH-004
  Scenario: Clicking a skill pill navigates to the CV with scrollTop
    When a visitor opens the home page
    And the visitor clicks the "TypeScript" skill pill
    Then the URL becomes /cv?search=TypeScript&scrollTop=true

  # Behaviour: GH-009
  Scenario: Clearing the search box empties the term and removes it from the URL
    When a visitor opens the home page with search term "TypeScript"
    And the visitor clears the search box
    Then the search box is empty
    And the URL becomes /

  # Behaviour: GH-010
  Scenario: Search ignores letter case on the personal projects page and the CV
    When a visitor opens the personal projects page with search term "typescript"
    Then the projects that name TypeScript are listed
    When a visitor opens the CV page with search term "typescript"
    Then the CV entries that name TypeScript are listed
