Feature: CV page

  As a visitor to wahidyankf-web
  I want the CV page to show my career and education history
  So that I can browse my professional background

  Background:
    Given the app is running

  # Behaviour: GH-002
  Scenario: CV renders the Curriculum Vitae heading
    When a visitor opens the CV page
    Then the H1 shows "Curriculum Vitae"

  # Behaviour: GH-002
  Scenario: CV renders a search input
    When a visitor opens the CV page
    Then a search input with placeholder "Search CV entries..." is visible

  # Behaviour: GH-002
  Scenario: CV renders the Highlights section header
    When a visitor opens the CV page
    Then a "Highlights" section header is visible

  # Behaviour: GH-004
  Scenario: CV cross-linked via scrollTop query scrolls into the entries
    When a visitor opens the CV page with search term "TypeScript" and scrollTop true
    Then the page scrolls past Highlights into the matching entries

  # Behaviour: GH-017
  Scenario: CV offers a downloadable PDF
    When a visitor opens the CV page
    Then a "Download CV (PDF)" link pointing at the generated PDF is visible

  # Behaviour: GH-011
  Scenario: Typing in the CV search box shows the matching entries and hides the rest
    When a visitor opens the CV page
    And the visitor types "GudangAda" in the CV search box
    Then the CV entries for "GudangAda" are shown
    And the CV entries for "Hijra" are hidden
